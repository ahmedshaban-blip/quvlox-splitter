import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { describeStatus, gitAuthHeader, RepoAccessError } from './http-errors.ts';
import type { GitHubEndpoints } from './codeload-client.ts';

/** The tarball as a stream, so the Worker never buffers a whole repository. */
export async function streamTarball(
  ref: RepoRef,
  commit: string,
  endpoints: GitHubEndpoints,
  token?: string,
): Promise<Response> {
  const headers: Record<string, string> = { 'User-Agent': 'quvlox-splitter' };
  const trimmed = (token ?? '').trim();
  if (trimmed !== '') headers.Authorization = gitAuthHeader(trimmed);
  const url = `${endpoints.codeload}/${ref.owner}/${ref.name}/tar.gz/${commit}`;
  const upstream = await fetch(url, { headers });
  if (!upstream.ok || !upstream.body) {
    throw new RepoAccessError(describeStatus(upstream.status, Boolean(token)), upstream.status);
  }
  return new Response(upstream.body, {
    status: 200,
    headers: { 'Content-Type': 'application/gzip', 'Content-Length': upstream.headers.get('Content-Length') ?? '' },
  });
}
