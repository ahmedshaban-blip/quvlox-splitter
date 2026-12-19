import type { RepoFile } from '../entities/repo-file.ts';
import { normaliseQuery } from './path-search.ts';

export interface QueryHits {
  readonly query: string;
  readonly paths: readonly string[];
}

export interface BulkMatch {
  /** Every file matching at least one query, once, by path. */
  readonly matched: readonly RepoFile[];
  readonly perQuery: readonly QueryHits[];
  readonly notFound: readonly string[];
  /** Queries that hit more than one file, e.g. index.ts in several folders. */
  readonly ambiguous: readonly QueryHits[];
}

interface Index {
  readonly files: readonly RepoFile[];
  readonly byPath: ReadonlyMap<string, RepoFile>;
  readonly byName: ReadonlyMap<string, readonly string[]>;
}

/** One pass over the files: lower-case path index and a base-name index. */
function buildIndex(files: readonly RepoFile[]): Index {
  const byPath = new Map<string, RepoFile>();
  const byName = new Map<string, string[]>();
  for (const file of files) {
    const lower = file.path.toLowerCase();
    byPath.set(lower, file);
    const name = lower.slice(lower.lastIndexOf('/') + 1);
    const known = byName.get(name);
    if (known) known.push(file.path);
    else byName.set(name, [file.path]);
  }
  return { files, byPath, byName };
}

/**
 * Exact path, then exact file name, then a path suffix for queries with a slash,
 * and only when none of those hit, the substring behaviour the single box uses.
 */
function resolveOne(query: string, index: Index): string[] {
  const exactPath = index.byPath.get(query);
  if (exactPath) return [exactPath.path];

  if (!query.includes('/')) {
    const named = index.byName.get(query);
    if (named && named.length > 0) return [...named];
  } else {
    const suffix = `/${query}`;
    const bySuffix = index.files.filter((file) => file.path.toLowerCase().endsWith(suffix)).map((file) => file.path);
    if (bySuffix.length > 0) return bySuffix;
  }

  return index.files.filter((file) => file.path.toLowerCase().includes(query)).map((file) => file.path);
}

export function matchBulk(files: readonly RepoFile[], queries: readonly string[]): BulkMatch {
  const index = buildIndex(files);
  const perQuery: QueryHits[] = [];
  const notFound: string[] = [];
  const ambiguous: QueryHits[] = [];
  const seen = new Set<string>();

  for (const raw of queries) {
    const query = normaliseQuery(raw);
    if (query === '') continue;
    const paths = resolveOne(query, index);
    if (paths.length === 0) {
      notFound.push(query);
      continue;
    }
    const hits = { query, paths };
    perQuery.push(hits);
    if (paths.length > 1) ambiguous.push(hits);
    for (const path of paths) seen.add(path);
  }

  const matched = [...seen]
    .map((path) => index.byPath.get(path.toLowerCase()))
    .filter((file): file is RepoFile => file !== undefined)
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  return { matched, perQuery, notFound, ambiguous };
}
