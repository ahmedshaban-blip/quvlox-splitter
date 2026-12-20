import { useMemo, useState } from 'react';
import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import type { RepoFile } from '../../../domain/entities/repo-file.ts';
import { allDirectories, buildTree, flattenTree } from '../../../domain/services/file-tree.ts';
import { filterPaths, selectAll } from '../../../domain/services/download-filter.ts';
import type { LinkListing } from '../../../data/github/folder-zip.ts';

export interface NodeCount {
  readonly on: number;
  readonly total: number;
}

function toFiles(listing: LinkListing | null): RepoFile[] {
  if (listing === null) return [];
  return listing.paths.map((path) => ({ path, bytes: listing.sizes.get(path) ?? 0, kind: 'text' as const, reason: null }));
}

function countNodes(tree: readonly TreeNode[], selected: ReadonlySet<string>): Map<string, NodeCount> {
  const map = new Map<string, NodeCount>();
  const walk = (node: TreeNode): NodeCount => {
    let on = 0;
    let total = 0;
    for (const child of node.children) {
      const childCount = walk(child);
      on += childCount.on;
      total += childCount.total;
    }
    if (!node.dir) {
      total += 1;
      if (selected.has(node.path)) on += 1;
    }
    map.set(node.path, { on, total });
    return { on, total };
  };
  for (const node of tree) walk(node);
  return map;
}

/** Everything the download tree needs to draw and to tick: the card stays layout. */
export function useDownloadSelection(listing: LinkListing | null) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [query, setQuery] = useState('');
  const files = useMemo(() => toFiles(listing), [listing]);
  const visible = useMemo(() => {
    const shown = new Set(filterPaths(listing?.paths ?? [], query));
    return files.filter((file) => shown.has(file.path));
  }, [files, query, listing]);
  const tree = useMemo(() => buildTree(visible), [visible]);
  const rows = useMemo(() => flattenTree(tree, new Set(allDirectories(tree))), [tree]);
  const counts = useMemo(() => countNodes(tree, picked), [tree, picked]);

  const toggle = (node: TreeNode): void => {
    const count = counts.get(node.path);
    const allOn = count !== undefined && count.total > 0 && count.on === count.total;
    const next = new Set(picked);
    if (allOn) next.delete(node.path);
    else next.add(node.path);
    setPicked(next);
  };

  const pickAllVisible = (): void => setPicked(selectAll(picked, visible.map((file) => file.path)));
  const clearAll = (): void => setPicked(new Set());

  return { picked, setPicked, query, setQuery, files, visible, tree, rows, counts, toggle, pickAllVisible, clearAll };
}
