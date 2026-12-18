import { fetchRefAdvertisement, PUBLIC_GITHUB } from '../data/github/codeload-client.ts';
import { streamTarball } from '../data/github/codeload-stream.ts';
import { RepoAccessError } from '../data/github/http-errors.ts';
import { parseRefAdvertisement, resolveRef } from '../data/github/ref-resolver.ts';
import { RepoRef } from '../domain/values/repo-ref.ts';

export interface WorkerEnv {
  readonly ALLOWED_ORIGIN?: string;
}

const MAX_TARBALL_BYTES = 200 * 1024 * 1024;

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

async function handleFetch(request: Request, env: WorkerEnv): Promise<Response> {
  const headers = cors(env, request);
  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '') || undefined;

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
    const advertisement = await fetchRefAdvertisement(ref, PUBLIC_GITHUB, token);
    const refs = parseRefAdvertisement(advertisement);
    const commit = resolveRef(refs, ref.branch);
    if (!commit) return fail(`Branch "${ref.branch}" does not exist on ${ref.slug}.`, 404, headers);

    const upstream = await streamTarball(ref, commit, PUBLIC_GITHUB, token);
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
  if (url.pathname !== '/api/fetch') return fail('Not found.', 404, cors(env, request));
  if (request.method !== 'POST') return fail('Use POST.', 405, cors(env, request));
  return handleFetch(request, env);
}
