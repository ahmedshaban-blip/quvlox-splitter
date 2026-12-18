/** Convert to .txt, or keep the file's own name and extension. */
export type TxtNaming = 'convert' | 'keep';

/** One source file delivered on its own, unchanged. */
export interface TxtEntry {
  readonly path: string;
  readonly deliveredPath: string;
  readonly bytes: number;
  readonly sha256: string;
}

export interface TxtBuild {
  readonly entries: readonly TxtEntry[];
  readonly naming: TxtNaming;
  /** delivered path -> the original bytes, untouched. */
  readonly contents: ReadonlyMap<string, Uint8Array>;
  readonly manifestJson: string;
  readonly manifestMarkdown: string;
  readonly bytes: number;
  readonly binaryFiles: readonly { readonly path: string; readonly bytes: number }[];
  readonly skippedFiles: readonly { readonly path: string; readonly reason: string }[];
  readonly excluded: { readonly files: number; readonly bytes: number; readonly paths: readonly string[] } | null;
  readonly verified: boolean;
}
