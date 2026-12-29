/**
 * The browser talks to api.github.com and raw.githubusercontent.com directly for
 * public repositories: no tarball through the Worker, and no CORS problem, because
 * both hosts send permissive CORS headers. Private repositories never come here.
 */
import { describeStatus } from './http-errors.ts';

const API = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com';

export class ApiUnavailable extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiUnavailable';
    this.status = status;
  }
}

export interface TreeEntry {
  readonly path: string;
  readonly size: number;
}

function headers(token?: string): Record<string, string> {
  const out: Record<string, string> = { Accept: 'application/vnd.github+json' };
  const trimmed = (token ?? '').trim();
  if (trimmed !== '') out.Authorization = `Bearer ${trimmed}`;
  return out;
}

/** GitHub says the hourly allowance is gone in the headers, before the body is read. */
function isRateLimited(response: Response): boolean {
  return response.status === 429
    || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
}

async function getJson<T>(url: string, token: string | undefined, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { headers: headers(token), signal });
  if (!response.ok) {
    const hasToken = (token ?? '').trim() !== '';
    throw new ApiUnavailable(describeStatus(response.status, hasToken, isRateLimited(response)), response.status);
  }
  return (await response.json()) as T;
}

/**
 * GitHub answers 422 "No commit found for SHA: <ref>" for a ref it cannot resolve,
 * where every other read of the same thing is a 404. Measured on
 * /repos/ahmedshaban-blip/web-skills/commits/main%2Fweb-performance-optimization.
 * Callers walk a branch ladder and only step past a missing ref, so the answer has
 * to arrive as the missing ref it is, or a folder link dies on its first candidate.
 */
async function commitJson<T>(url: string, token: string | undefined, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { headers: headers(token), signal });
  if (response.status === 422) {
    throw new ApiUnavailable(describeStatus(404, (token ?? '').trim() !== ''), 404);
  }
  if (!response.ok) {
    throw new ApiUnavailable(describeStatus(response.status, (token ?? '').trim() !== '', isRateLimited(response)), response.status);
  }
  return (await response.json()) as T;
}

export async function defaultBranchOf(owner: string, name: string, token?: string, signal?: AbortSignal): Promise<string> {
  const repo = await getJson<{ default_branch: string }>(`${API}/repos/${owner}/${name}`, token, signal);
  return repo.default_branch;
}

/** The commit a ref points at, so every later request can use an immutable sha. */
export async function commitOf(owner: string, name: string, ref: string, token?: string, signal?: AbortSignal): Promise<string> {
  const commit = await commitJson<{ sha: string }>(`${API}/repos/${owner}/${name}/commits/${encodeURIComponent(ref)}`, token, signal);
  return commit.sha;
}

export interface TreeListing {
  readonly commit: string;
  readonly files: readonly TreeEntry[];
  readonly truncated: boolean;
}

/** One recursive listing of the whole tree at a ref. */
export async function listTree(owner: string, name: string, ref: string, token?: string, signal?: AbortSignal): Promise<TreeListing> {
  const commit = await commitOf(owner, name, ref, token, signal);
  const tree = await getJson<{ tree: { path: string; type: string; size?: number }[]; truncated?: boolean }>(
    `${API}/repos/${owner}/${name}/git/trees/${commit}?recursive=1`,
    token,
    signal,
  );
  const files = tree.tree
    .filter((entry) => entry.type === 'blob')
    .map((entry) => ({ path: entry.path, size: entry.size ?? 0 }));
  return { commit, files, truncated: tree.truncated === true };
}

export async function fetchRawFile(owner: string, name: string, commit: string, path: string, signal?: AbortSignal): Promise<Uint8Array> {
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(`${RAW}/${owner}/${name}/${commit}/${encoded}`, { signal });
  if (!response.ok) throw new ApiUnavailable(`raw ${response.status} for ${path}`, response.status);
  return new Uint8Array(await response.arrayBuffer());
}

/** Run async work over a list with a fixed ceiling, preserving order. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, run: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await run(items[index] as T, index);
    }
  });
  await Promise.all(workers);
  return results;
}
