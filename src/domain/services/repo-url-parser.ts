import { RepoRef } from '../values/repo-ref.ts';

const HOSTS = new Set(['github.com', 'www.github.com']);

export interface ParsedRepo {
  readonly ref: RepoRef;
  /** Longest-first guesses taken from a /tree/ link, before any network check. */
  readonly branchCandidates: readonly string[];
  /** The whole path after /tree/, so a subfolder can be reported once a branch matches. */
  readonly treeRemainder: string | null;
}

/** Everything after /tree/, longest candidate first: "a/b/c", "a/b", "a". */
export function branchCandidatesFrom(remainder: string): string[] {
  const parts = remainder.split('/').filter((part) => part !== '');
  return parts.map((_, index) => parts.slice(0, parts.length - index).join('/'));
}

/**
 * Accepts a github url, with or without scheme, plus an optional /tree/<branch>/<sub path>
 * or /blob/<branch>/<file path>. The branch is not guessed here: everything after the
 * marker becomes a longest-first ladder for the caller to check against the repo.
 */
export function parseRepoUrl(input: string, branch: string): ParsedRepo {
  const trimmed = input.trim();
  if (trimmed === '') throw new Error('Paste a GitHub repository URL.');
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error('That does not look like a URL.');
  }
  if (!HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error('Only github.com repositories are supported.');
  }
  const parts = url.pathname.split('/').filter((part) => part !== '');
  if (parts.length < 2) throw new Error('The URL needs an owner and a repository name.');
  const owner = parts[0] as string;
  const name = (parts[1] as string).replace(/\.git$/i, '');
  const markerIndex = Math.max(parts.indexOf('tree'), parts.indexOf('blob'));
  const remainder = markerIndex > 0 && parts.length > markerIndex + 1 ? parts.slice(markerIndex + 1).join('/') : null;
  const candidates = remainder ? branchCandidatesFrom(remainder) : [];
  const chosen = branch.trim() !== '' ? branch.trim() : (candidates[0] ?? 'HEAD');
  return { ref: RepoRef.of(owner, name, chosen), branchCandidates: candidates, treeRemainder: remainder };
}
