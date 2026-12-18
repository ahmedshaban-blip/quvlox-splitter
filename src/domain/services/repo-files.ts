import type { RepoFile } from '../entities/repo-file.ts';
import type { SourceFile } from '../entities/source-file.ts';
import type { SplitOptions } from '../entities/split-options.ts';
import { selectFiles } from './file-selector.ts';

export interface EntrySummary {
  readonly files: readonly RepoFile[];
  readonly textFiles: number;
  readonly binaryFiles: number;
  readonly skippedFiles: number;
  readonly textBytes: number;
}

/** Every entry in the tarball, labelled with whether it can go into a part. */
export function describeEntries(entries: readonly SourceFile[], options: SplitOptions): EntrySummary {
  const selection = selectFiles(entries, options);
  const included = new Set(selection.included);
  const binary = new Set(selection.binary.map((entry) => entry.path));
  const reasons = new Map(selection.skipped.map((entry) => [entry.path, entry.reason]));

  const files: RepoFile[] = entries
    .map((entry) => {
      const path = entry.path;
      const bytes = entry.bytes.length;
      if (included.has(path)) return { path, bytes, kind: 'text' as const, reason: null };
      if (binary.has(path)) return { path, bytes, kind: 'binary' as const, reason: 'binary' };
      return { path, bytes, kind: 'skipped' as const, reason: reasons.get(path) ?? 'filtered out' };
    })
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  return {
    files,
    textFiles: selection.included.length,
    binaryFiles: selection.binary.length,
    skippedFiles: selection.skipped.length,
    textBytes: files.filter((file) => file.kind === 'text').reduce((sum, file) => sum + file.bytes, 0),
  };
}
