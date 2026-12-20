import type { RepoFile } from '../entities/repo-file.ts';
import type { SourceFile } from '../entities/source-file.ts';
import type { SplitOptions } from '../entities/split-options.ts';
import type { ProgressSink } from '../ports/progress-sink.ts';
import type { RepoRef } from '../values/repo-ref.ts';
import { hasBinaryExtension, underSkippedDirectory } from './binary-detection.ts';
import { buildTree } from './file-tree.ts';
import { describeEntries } from './repo-files.ts';
import type { PreparedRepo } from './prepare-repository.ts';

export interface ListedFile {
  readonly path: string;
  readonly size: number;
}

export interface TextOnlyDependencies {
  /** One recursive listing, no file contents. */
  readonly list: (repo: RepoRef, signal?: AbortSignal) => Promise<{ readonly commit: string; readonly defaultBranch: string; readonly files: readonly ListedFile[] }>;
  /** One request per text file, straight from raw.githubusercontent.com. */
  readonly readFile: (repo: RepoRef, commit: string, path: string, signal?: AbortSignal) => Promise<Uint8Array>;
  readonly concurrency?: number;
  readonly progress?: ProgressSink;
  readonly signal?: AbortSignal;
}

const DEFAULT_CONCURRENCY = 16;

/**
 * Text-only fetch: the tree listing names every file with its size, and only the
 * files that look like text are downloaded. Binary files still appear in the output
 * with their real sizes, marked as not downloaded, so nothing pretends to be a full copy.
 */
export async function prepareTextOnly(
  repo: RepoRef,
  options: SplitOptions,
  deps: TextOnlyDependencies,
): Promise<PreparedRepo> {
  const progress = deps.progress;
  progress?.emit({ stage: 'fetching', message: `${repo.slug} · text files only` });
  const listing = await deps.list(repo, deps.signal);
  const textish = listing.files.filter((file) => !hasBinaryExtension(file.path) && !underSkippedDirectory(file.path));
  const binaryish = listing.files.filter((file) => !textish.includes(file));

  const entries: SourceFile[] = [];
  let done = 0;
  const concurrency = deps.concurrency ?? DEFAULT_CONCURRENCY;
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, textish.length) }, async () => {
    while (cursor < textish.length) {
      const index = cursor;
      cursor += 1;
      const file = textish[index] as ListedFile;
      const bytes = await deps.readFile(repo, listing.commit, file.path, deps.signal);
      entries.push({ path: file.path, bytes } as SourceFile);
      done += 1;
      progress?.emit({ stage: 'fetching', message: `${done}/${textish.length} text files`, filesScanned: done });
    }
  });
  await Promise.all(workers);

  const summary = describeEntries(entries, options);
  // Files we never downloaded keep their listed size and are labelled as binary.
  const downloaded = new Set(summary.files.map((file) => file.path));
  const notDownloaded: RepoFile[] = binaryish
    .filter((file) => !downloaded.has(file.path))
    .map((file) => ({ path: file.path, bytes: file.size, kind: 'binary' as const, reason: 'binary · not downloaded' }));
  const files = [...summary.files, ...notDownloaded].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const binaryFiles = files.filter((file) => file.kind === 'binary').length;

  progress?.emit({ stage: 'filtering', filesScanned: listing.files.length, textFiles: summary.textFiles, binarySkipped: binaryFiles });
  if (summary.textFiles === 0) {
    throw new Error('no text files matched. Loosen include/exclude and try again.');
  }

  return {
    snapshot: { commit: listing.commit, defaultBranch: listing.defaultBranch, archive: new Uint8Array(0) },
    entries,
    files,
    tree: buildTree(files),
    textFiles: summary.textFiles,
    binaryFiles,
    skippedFiles: summary.skippedFiles,
    textBytes: summary.textBytes,
    fetchMode: 'text-only',
  };
}
