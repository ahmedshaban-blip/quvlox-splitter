import type { RepoFile } from './repo-file.ts';

/** A folder or a file, with the totals the checkboxes need. */
export interface TreeNode {
  readonly name: string;
  readonly path: string;
  readonly dir: boolean;
  readonly bytes: number;
  readonly files: number;
  /** Files under this node that can go into a part. */
  readonly selectable: number;
  readonly file: RepoFile | null;
  readonly children: readonly TreeNode[];
}
