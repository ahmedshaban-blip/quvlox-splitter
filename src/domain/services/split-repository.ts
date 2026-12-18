import type { RunOutput } from '../entities/run-output.ts';
import type { SplitOptions } from '../entities/split-options.ts';
import type { ArchiveExtractor } from '../ports/archive-extractor.ts';
import type { ProgressSink } from '../ports/progress-sink.ts';
import type { RepoSource } from '../ports/repo-source.ts';
import type { RepoRef } from '../values/repo-ref.ts';
import { prepareRepository } from './prepare-repository.ts';
import { splitPrepared } from './split-prepared.ts';
import { textPaths } from './selection-set.ts';

export interface SplitDependencies {
  readonly source: RepoSource;
  readonly extractor: ArchiveExtractor;
  readonly progress?: ProgressSink;
  readonly now?: () => Date;
}

export interface SplitRequest {
  readonly repo: RepoRef;
  readonly options: SplitOptions;
  readonly token?: string;
  readonly signal?: AbortSignal;
}

/** Fetch, then pack every text file: the one-shot path the script follows. */
export async function splitRepository(request: SplitRequest, deps: SplitDependencies): Promise<RunOutput> {
  const prepared = await prepareRepository(request, deps);
  return splitPrepared(
    prepared,
    { repo: request.repo, options: request.options, choice: { paths: textPaths(prepared.files) } },
    deps,
  );
}

export { prepareRepository, splitPrepared };
export type { PreparedRepo, PrepareDependencies, PrepareRequest } from './prepare-repository.ts';
export type { SplitChoice, SplitPreparedDependencies } from './split-prepared.ts';
