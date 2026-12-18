import type { RepoFile } from '../entities/repo-file.ts';

/**
 * What the path box means: a bare name finds a file in any folder, a query with
 * a slash is read as a path, and case, a leading ./ or / never matter.
 */
export function normaliseQuery(raw: string): string {
  let query = raw.trim().toLowerCase();
  while (query.startsWith('./')) query = query.slice(2);
  query = query.replace(/^\/+/, '');
  return query;
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/**
 * 0 when the file's own name matches, 1 when only its folders do, -1 for no
 * match, so a name hit sorts above a path hit.
 */
export function matchRank(path: string, rawQuery: string): number {
  const query = normaliseQuery(rawQuery);
  if (query === '') return 0;
  const lower = path.toLowerCase();
  if (query.includes('/')) return lower.includes(query) ? 1 : -1;
  if (baseName(lower).includes(query)) return 0;
  return lower.includes(query) ? 1 : -1;
}

export function matchesQuery(path: string, rawQuery: string): boolean {
  return matchRank(path, rawQuery) >= 0;
}

/** Files to show for a query, name hits first, then path hits, each by path. */
export function filterFiles(files: readonly RepoFile[], rawQuery: string): readonly RepoFile[] {
  const query = normaliseQuery(rawQuery);
  if (query === '') return files;
  return files
    .map((file) => ({ file, rank: matchRank(file.path, query) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank || (a.file.path < b.file.path ? -1 : a.file.path > b.file.path ? 1 : 0))
    .map((entry) => entry.file);
}
