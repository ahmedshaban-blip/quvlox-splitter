import type { TreeNode } from '../entities/file-tree.ts';
import type { RepoFile } from '../entities/repo-file.ts';

interface Draft {
  readonly name: string;
  readonly path: string;
  readonly dir: boolean;
  readonly children: Map<string, Draft>;
  file: RepoFile | null;
}

function draft(name: string, path: string, dir: boolean): Draft {
  return { name, path, dir, children: new Map(), file: null };
}

function add(root: Draft, file: RepoFile): void {
  const segments = file.path.split('/');
  let node = root;
  let prefix = '';
  segments.forEach((segment, index) => {
    prefix = prefix === '' ? segment : `${prefix}/${segment}`;
    const last = index === segments.length - 1;
    let next = node.children.get(segment);
    if (!next) {
      next = draft(segment, prefix, !last);
      node.children.set(segment, next);
    }
    if (last) next.file = file;
    node = next;
  });
}

function byName(a: TreeNode, b: TreeNode): number {
  if (a.dir !== b.dir) return a.dir ? -1 : 1;
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

function seal(node: Draft): TreeNode {
  const children = [...node.children.values()].map(seal).sort(byName);
  const own = node.file;
  return {
    name: node.name,
    path: node.path,
    dir: node.dir,
    bytes: children.reduce((sum, child) => sum + child.bytes, own ? own.bytes : 0),
    files: children.reduce((sum, child) => sum + child.files, own ? 1 : 0),
    selectable: children.reduce((sum, child) => sum + child.selectable, own && own.kind === 'text' ? 1 : 0),
    file: own,
    children,
  };
}

/** Folders first, then files, both alphabetical, with totals rolled up. */
export function buildTree(files: readonly RepoFile[]): readonly TreeNode[] {
  const root = draft('', '', true);
  for (const file of files) add(root, file);
  return seal(root).children;
}

export interface FlatNode {
  readonly node: TreeNode;
  readonly depth: number;
}

/** Rows to draw: children only when their folder is open. */
export function flattenTree(nodes: readonly TreeNode[], open: ReadonlySet<string>, depth = 0): FlatNode[] {
  const rows: FlatNode[] = [];
  for (const node of nodes) {
    rows.push({ node, depth });
    if (node.dir && open.has(node.path)) rows.push(...flattenTree(node.children, open, depth + 1));
  }
  return rows;
}

/** Every file path under a node, for a folder's box. */
export function pathsUnder(node: TreeNode): string[] {
  if (!node.dir) return node.file && node.file.kind === 'text' ? [node.file.path] : [];
  const found: string[] = [];
  for (const child of node.children) found.push(...pathsUnder(child));
  return found;
}

export function allDirectories(nodes: readonly TreeNode[], found: string[] = []): string[] {
  for (const node of nodes) {
    if (node.dir) {
      found.push(node.path);
      allDirectories(node.children, found);
    }
  }
  return found;
}
