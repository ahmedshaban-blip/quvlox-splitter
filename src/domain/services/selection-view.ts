import type { TreeNode } from '../entities/file-tree.ts';
import type { RepoFile } from '../entities/repo-file.ts';
import { isSelected, type SelectionState } from './selection-set.ts';

export interface NodeCount {
  readonly on: number;
  readonly total: number;
}

export interface SelectionView {
  readonly selected: ReadonlySet<string>;
  readonly counts: ReadonlyMap<string, NodeCount>;
  readonly filesSelected: number;
  readonly filesTotal: number;
  readonly bytesSelected: number;
}

/** One pass over the files: what is ticked, and how each folder's box should look. */
export function buildSelectionView(
  files: readonly RepoFile[],
  tree: readonly TreeNode[],
  state: SelectionState,
): SelectionView {
  const selected = new Set<string>();
  let filesTotal = 0;
  let bytesSelected = 0;
  for (const file of files) {
    if (file.kind !== 'text') continue;
    filesTotal += 1;
    if (isSelected(file, state)) {
      selected.add(file.path);
      bytesSelected += file.bytes;
    }
  }

  const counts = new Map<string, NodeCount>();
  const walk = (node: TreeNode): NodeCount => {
    let on = 0;
    let total = 0;
    for (const child of node.children) {
      const childCount = walk(child);
      on += childCount.on;
      total += childCount.total;
    }
    if (!node.dir && node.file && node.file.kind === 'text') {
      total += 1;
      if (selected.has(node.file.path)) on += 1;
    }
    counts.set(node.path, { on, total });
    return { on, total };
  };
  for (const node of tree) walk(node);

  return { selected, counts, filesSelected: selected.size, filesTotal, bytesSelected };
}
