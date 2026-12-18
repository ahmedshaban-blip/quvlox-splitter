import { RepoRef } from '../values/repo-ref.ts';

const HOSTS = new Set(['github.com', 'www.github.com']);

export interface ParsedRepo {
  readonly ref: RepoRef;
  readonly branchFromUrl: string | null;
}

/** Accepts a github url, with or without scheme, plus an optional /tree/<branch>. */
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
  const treeIndex = parts.indexOf('tree');
  const branchFromUrl = treeIndex > 0 && parts.length > treeIndex + 1 ? parts.slice(treeIndex + 1).join('/') : null;
  const chosen = branch.trim() !== '' ? branch.trim() : (branchFromUrl ?? 'HEAD');
  return { ref: RepoRef.of(owner, name, chosen), branchFromUrl };
}
