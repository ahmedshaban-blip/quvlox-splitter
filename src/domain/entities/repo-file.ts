/** One file as the tree sees it: packable, binary, or filtered out before it can be picked. */
export type FileKind = 'text' | 'binary' | 'skipped';

export interface RepoFile {
  readonly path: string;
  readonly bytes: number;
  readonly kind: FileKind;
  /** Why it cannot be picked, when it cannot. */
  readonly reason: string | null;
}
