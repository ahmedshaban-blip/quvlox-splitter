/**
 * How much of a repository the browser pulls over the wire before splitting.
 * Both modes pack the same text files; they differ in what is downloaded and in
 * what the manifest says about the binaries.
 */
export type FetchMode = 'full' | 'text-only';

export const DEFAULT_FETCH_MODE: FetchMode = 'full';

export function isFetchMode(value: string): value is FetchMode {
  return value === 'full' || value === 'text-only';
}

/** Only a text-only fetch changes what the output claims about binaries. */
export function binariesDownloaded(mode: FetchMode): boolean {
  return mode === 'full';
}
