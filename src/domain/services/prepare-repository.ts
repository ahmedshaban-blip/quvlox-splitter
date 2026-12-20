import type { TreeNode } from '../entities/file-tree.ts';
import type { RepoFile } from '../entities/repo-file.ts';
import type { SourceFile } from '../entities/source-file.ts';
import type { SplitOptions } from '../entities/split-options.ts';
import type { ArchiveExtractor } from '../ports/archive-extractor.ts';
import type { ProgressSink } from '../ports/progress-sink.ts';
import type { RepoSnapshot, RepoSource } from '../ports/repo-source.ts';
import type { RepoRef } from '../values/repo-ref.ts';
import type { FetchMode } from '../values/fetch-mode.ts';
import { buildTree } from './file-tree.ts';
import { describeEntries } from './repo-files.ts';

export interface PrepareRequest {
  readonly repo: RepoRef;
  readonly options: SplitOptions;
  readonly token?: string;
  readonly signal?: AbortSignal;
}

export interface PrepareDependencies {
  readonly source: RepoSource;
  readonly extractor: ArchiveExtractor;
  readonly progress?: ProgressSink;
}

/** One tarball, held in memory, so the tree and the split share it. */
export interface PreparedRepo {
  readonly snapshot: RepoSnapshot;
  readonly entries: readonly SourceFile[];
  readonly files: readonly RepoFile[];
  readonly tree: readonly TreeNode[];
  readonly textFiles: number;
  readonly binaryFiles: number;
  readonly skippedFiles: number;
  readonly textBytes: number;
  /** Which fetch produced this: 'full' downloaded everything, 'text-only' skipped binaries. */
  readonly fetchMode: FetchMode;
}

export async function prepareRepository(request: PrepareRequest, deps: PrepareDependencies): Promise<PreparedRepo> {
  const { options, repo } = request;
  const progress = deps.progress;
  progress?.emit({ stage: 'fetching', message: repo.slug });
  const snapshot = await deps.source.fetchSnapshot(repo, { token: request.token, signal: request.signal });
  progress?.emit({ stage: 'extracting' });
  const entries = await deps.extractor.extract(snapshot.archive);
  const summary = describeEntries(entries, options);
  progress?.emit({
    stage: 'filtering',
    filesScanned: entries.length,
    textFiles: summary.textFiles,
    binarySkipped: summary.binaryFiles,
  });
  if (summary.textFiles === 0) {
    throw new Error('no text files matched. Loosen include/exclude and try again.');
  }
  return {
    snapshot,
    entries,
    files: summary.files,
    tree: buildTree(summary.files),
    textFiles: summary.textFiles,
    binaryFiles: summary.binaryFiles,
    skippedFiles: summary.skippedFiles,
    textBytes: summary.textBytes,
    fetchMode: 'full',
  };
}
