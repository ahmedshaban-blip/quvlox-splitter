import type { RepoFile } from '../entities/repo-file.ts';

export interface SelectionExtras {
  readonly binary: readonly { readonly path: string; readonly bytes: number }[];
  readonly skipped: readonly { readonly path: string; readonly reason: string }[];
  readonly excludedByChoice?: { readonly files: number; readonly bytes: number; readonly paths: readonly string[] };
}

/** The three lists the manifest needs about files that are not packed. */
export function selectionExtras(files: readonly RepoFile[], wanted: ReadonlySet<string>): SelectionExtras {
  const binary = files.filter((file) => file.kind === 'binary').map((file) => ({ path: file.path, bytes: file.bytes }));
  const skipped = files.filter((file) => file.kind === 'skipped').map((file) => ({ path: file.path, reason: file.reason ?? 'filtered out' }));
  const leftOut = files.filter((file) => file.kind === 'text' && !wanted.has(file.path));
  const excludedByChoice = leftOut.length === 0
    ? undefined
    : {
        files: leftOut.length,
        bytes: leftOut.reduce((sum, file) => sum + file.bytes, 0),
        paths: leftOut.map((file) => file.path),
      };
  return { binary, skipped, excludedByChoice };
}
