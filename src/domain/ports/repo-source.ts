import type { RepoRef } from '../values/repo-ref.ts';

export interface FetchOptions {
  /** Passed per request by the browser, never stored server side. */
  readonly token?: string;
  readonly signal?: AbortSignal;
}

export interface RepoSnapshot {
  readonly commit: string;
  readonly defaultBranch: string;
  readonly archive: Uint8Array;
}

export interface RepoSource {
  fetchSnapshot(ref: RepoRef, options?: FetchOptions): Promise<RepoSnapshot>;
}
