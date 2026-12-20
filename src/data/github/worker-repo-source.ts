import type { FetchOptions, RepoSnapshot, RepoSource } from '../../domain/ports/repo-source.ts';
import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { RepoAccessError } from './http-errors.ts';

/** Read a response body chunk by chunk, so a slow download can report its bytes. */
async function readWithProgress(
  body: ReadableStream<Uint8Array>,
  total: number,
  onProgress: (received: number, total: number) => void,
): Promise<Uint8Array> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    chunks.push(value);
    received += value.length;
    onProgress(received, total);
  }
  const out = new Uint8Array(received);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/**
 * Browser side of the fetch: the Worker pulls the tarball, so codeload's missing
 * CORS headers never matter. The token rides in a header and is never stored.
 */
export class WorkerRepoSource implements RepoSource {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(baseUrl: string, fetchImpl: typeof fetch = fetch) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.fetchImpl = (input, init) => fetchImpl(input, init);
  }

  async fetchSnapshot(ref: RepoRef, options: FetchOptions = {}): Promise<RepoSnapshot> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = (options.token ?? '').trim();
    if (token !== '') headers.Authorization = `Bearer ${token}`;
    const response = await this.fetchImpl(`${this.baseUrl}/api/fetch`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ owner: ref.owner, name: ref.name, branch: ref.branch }),
      signal: options.signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new RepoAccessError(detail || `Fetch failed (${response.status}).`, response.status);
    }
    const commit = response.headers.get('x-commit') ?? '';
    const defaultBranch = response.headers.get('x-default-branch') ?? '';
    const total = Number(response.headers.get('content-length') ?? '0');
    const archive = options.onProgress && response.body
      ? await readWithProgress(response.body, total, options.onProgress)
      : new Uint8Array(await response.arrayBuffer());
    return { commit, defaultBranch, archive };
  }
}
