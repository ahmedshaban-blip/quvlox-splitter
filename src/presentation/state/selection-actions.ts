import type { TreeNode } from '../../domain/entities/file-tree.ts';
import type { RepoFile } from '../../domain/entities/repo-file.ts';
import { pathsUnder } from '../../domain/services/file-tree.ts';
import type { FilterId } from '../../domain/services/selection-filters.ts';
import { everything, textPaths, withFilter, withPaths, type SelectionState } from '../../domain/services/selection-set.ts';
import type { NodeCount } from '../features/download/use-download-selection.ts';

/** Every selection change the tree can ask for, as pure functions of the current set. */
export function filtered(selection: SelectionState, id: FilterId): SelectionState {
  return withFilter(selection, id);
}

export function toggledNode(selection: SelectionState, node: TreeNode, counts: ReadonlyMap<string, NodeCount>): SelectionState | null {
  const count = counts.get(node.path);
  const allOn = count !== undefined && count.total > 0 && count.on === count.total;
  const paths = node.dir ? pathsUnder(node) : node.file && node.file.kind === 'text' ? [node.file.path] : [];
  if (paths.length === 0) return null;
  return withPaths(selection, paths, !allOn);
}

export function withPathsChosen(selection: SelectionState, paths: readonly string[], value: boolean): SelectionState | null {
  if (paths.length === 0) return null;
  return withPaths(selection, paths, value);
}

export function allChosen(): SelectionState {
  return everything();
}

export function noneChosen(files: readonly RepoFile[]): SelectionState {
  return withPaths(everything(), textPaths(files), false);
}
