import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { describeStatus, gitAuthHeader, RepoAccessError } from './http-errors.ts';

export interface GitHubEndpoints {
  readonly web: string;
  readonly codeload: string;
  readonly fetchImpl?: typeof fetch;
}

export const PUBLIC_GITHUB: GitHubEndpoints = {
  web: 'https://github.com',
  codeload: 'https://codeload.github.com',
};

function authHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = { 'User-Agent': 'quvlox-splitter' };
  const trimmed = (token ?? '').trim();
  if (trimmed !== '') headers.Authorization = gitAuthHeader(trimmed);
  return headers;
}

/** One cheap request for the commit, so parts can carry the exact revision. */
export async function fetchRefAdvertisement(
  ref: RepoRef,
  endpoints: GitHubEndpoints,
  token?: string,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const url = `${endpoints.web}/${ref.owner}/${ref.name}/info/refs?service=git-upload-pack`;
  const response = await (endpoints.fetchImpl ?? fetch)(url, {
    headers: { ...authHeaders(token), Accept: 'application/x-git-upload-pack-advertisement' },
    signal,
  });
  if (!response.ok) throw new RepoAccessError(describeStatus(response.status, Boolean(token)), response.status);
  return new Uint8Array(await response.arrayBuffer());
}

/** The whole repository as one tarball, straight from codeload. */
export async function fetchTarball(
  ref: RepoRef,
  commit: string,
  endpoints: GitHubEndpoints,
  token?: string,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const url = `${endpoints.codeload}/${ref.owner}/${ref.name}/tar.gz/${commit}`;
  const response = await (endpoints.fetchImpl ?? fetch)(url, { headers: authHeaders(token), signal });
  if (!response.ok) throw new RepoAccessError(describeStatus(response.status, Boolean(token)), response.status);
  return new Uint8Array(await response.arrayBuffer());
}
