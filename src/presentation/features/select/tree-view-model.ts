import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import type { RepoFile } from '../../../domain/entities/repo-file.ts';
import { matchBulk, type BulkMatch } from '../../../domain/services/bulk-match.ts';
import { buildTree } from '../../../domain/services/file-tree.ts';
import { filterFiles, normaliseQuery } from '../../../domain/services/path-search.ts';
import { parseQueryList } from '../../../domain/services/query-list.ts';

export interface TreeView {
  readonly queries: readonly string[];
  readonly searching: boolean;
  /** More than one name in the box, so the bulk report and buttons apply. */
  readonly bulk: boolean;
  readonly matched: readonly RepoFile[];
  readonly tree: readonly TreeNode[];
  readonly report: BulkMatch | null;
}

/**
 * A single name keeps the old behaviour exactly; several names go through the
 * bulk matcher, and the tree shows the union of everything they hit.
 */
export function buildTreeView(files: readonly RepoFile[], rawQuery: string): TreeView {
  const queries = parseQueryList(rawQuery);
  if (queries.length === 0) {
    return { queries, searching: normaliseQuery(rawQuery) !== '', bulk: false, matched: files, tree: [], report: null };
  }
  if (queries.length === 1) {
    const matched = filterFiles(files, queries[0] as string);
    return { queries, searching: true, bulk: false, matched, tree: buildTree(matched), report: null };
  }
  const report = matchBulk(files, queries);
  return { queries, searching: true, bulk: true, matched: report.matched, tree: buildTree(report.matched), report };
}
