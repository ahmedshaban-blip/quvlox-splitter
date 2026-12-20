import { fetchRefAdvertisement, PUBLIC_GITHUB } from '../data/github/codeload-client.ts';
import { streamTarball } from '../data/github/codeload-stream.ts';
import { bearerToken, RepoAccessError } from '../data/github/http-errors.ts';
import { parseRefAdvertisement, resolveRef, type RemoteRefs } from '../data/github/ref-resolver.ts';
import { withTokenFallback } from '../data/github/token-fallback.ts';
import { resolveBranchCandidates } from '../domain/services/branch-resolver.ts';
import { RepoRef } from '../domain/values/repo-ref.ts';

export interface WorkerEnv {
  readonly ALLOWED_ORIGIN?: string;
}

const MAX_TARBALL_BYTES = 200 * 1024 * 1024;
const COMMIT_SHA = /^[0-9a-f]{40}$/i;

/**
 * A pinned commit is fetched as it is, so a listing and its bytes always agree;
 * anything else has to name a ref the remote actually advertises.
 */
export function commitFor(requested: string, refs: RemoteRefs): string | null {
  return COMMIT_SHA.test(requested) ? requested.toLowerCase() : (resolveRef(refs, requested) ?? null);
}

function cors(env: WorkerEnv, request: Request): Record<string, string> {
  const origin = env.ALLOWED_ORIGIN ?? request.headers.get('Origin') ?? '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Expose-Headers': 'x-commit, x-default-branch',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function fail(message: string, status: number, headers: Record<string, string>): Response {
  return new Response(message, { status, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
}

/** Which of the candidates from a /tree/ link is a real ref, if any. */
async function handleRefs(request: Request, env: WorkerEnv): Promise<Response> {
  const headers = { ...cors(env, request), 'Content-Type': 'application/json' };
  const token = bearerToken(request.headers.get('Authorization'));
  let body: { owner?: string; name?: string; candidates?: string[]; remainder?: string | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response('{"error":"bad body"}', { status: 400, headers });
  }
  let ref: RepoRef;
  try {
    ref = RepoRef.of(String(body.owner ?? ''), String(body.name ?? ''), 'HEAD');
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), { status: 400, headers });
  }
  try {
    const advertisement = await withTokenFallback(token, (use) => fetchRefAdvertisement(ref, PUBLIC_GITHUB, use));
    const refs = parseRefAdvertisement(advertisement);
    const names = new Set<string>();
    for (const name of refs.refs.keys()) {
      if (name.startsWith('refs/heads/')) names.add(name.slice('refs/heads/'.length));
      else if (name.startsWith('refs/tags/')) names.add(name.slice('refs/tags/'.length).replace(/\^\{\}$/, ''));
    }
    const match = resolveBranchCandidates(body.candidates ?? [], names, body.remainder ?? null);
    return new Response(JSON.stringify({ found: match !== null, match, defaultBranch: refs.defaultBranch }), { headers });
  } catch (error) {
    if (error instanceof RepoAccessError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers });
    }
    return new Response(JSON.stringify({ error: 'Could not reach GitHub.' }), { status: 502, headers });
  }
}

async function handleFetch(request: Request, env: WorkerEnv): Promise<Response> {
  const headers = cors(env, request);
  const token = bearerToken(request.headers.get('Authorization'));

  let body: { owner?: string; name?: string; branch?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return fail('Expected a JSON body.', 400, headers);
  }

  let ref: RepoRef;
  try {
    ref = RepoRef.of(String(body.owner ?? ''), String(body.name ?? ''), String(body.branch ?? 'HEAD'));
  } catch (error) {
    return fail((error as Error).message, 400, headers);
  }

  try {
    const advertisement = await withTokenFallback(token, (use) => fetchRefAdvertisement(ref, PUBLIC_GITHUB, use));
    const refs = parseRefAdvertisement(advertisement);
    const commit = commitFor(ref.branch, refs);
    if (!commit) return fail(`Branch "${ref.branch}" does not exist on ${ref.slug}.`, 404, headers);

    const upstream = await withTokenFallback(token, (use) => streamTarball(ref, commit, PUBLIC_GITHUB, use));
    const length = Number(upstream.headers.get('Content-Length') ?? '0');
    if (length > MAX_TARBALL_BYTES) {
      return fail('That repository is larger than the 200 MB limit.', 413, headers);
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        ...headers,
        'Content-Type': 'application/gzip',
        'x-commit': commit,
        'x-default-branch': refs.defaultBranch,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof RepoAccessError) return fail(error.message, error.status, headers);
    return fail('Could not reach GitHub. Try again.', 502, headers);
  }
}

/** One request in, one tarball out. Shared by the Cloudflare Worker and Vercel. */
export async function handleApiRequest(request: Request, env: WorkerEnv = {}): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env, request) });
  if (url.pathname === '/api/health') {
    return new Response('{"ok":true}', { headers: { ...cors(env, request), 'Content-Type': 'application/json' } });
  }
  if (url.pathname === '/api/refs') {
    if (request.method !== 'POST') return fail('Use POST.', 405, cors(env, request));
    return handleRefs(request, env);
  }
  if (url.pathname !== '/api/fetch') return fail('Not found.', 404, cors(env, request));
  if (request.method !== 'POST') return fail('Use POST.', 405, cors(env, request));
  return handleFetch(request, env);
}
