import { TarGzExtractor } from '../../data/archive/tar-extractor.ts';
import { fetchRawFile } from '../../data/github/github-api.ts';
import { listRepoTree } from '../../data/github/repo-tree.ts';
import { WorkerRepoSource } from '../../data/github/worker-repo-source.ts';
import type { RunProgress } from '../../domain/entities/run-progress.ts';
import type { SplitOptions } from '../../domain/entities/split-options.ts';
import { prepareRepository, type PreparedRepo } from '../../domain/services/prepare-repository.ts';
import { prepareTextOnly } from '../../domain/services/prepare-text-only.ts';
import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { apiBaseUrl } from '../config/api.ts';
import type { FormState } from './split-state.ts';

export interface FetchStageRequest {
  readonly repo: RepoRef;
  readonly options: SplitOptions;
  readonly form: FormState;
  readonly signal: AbortSignal;
  readonly onProgress: (progress: RunProgress) => void;
}

/** The one place that knows how a repository is downloaded, for both fetch modes. */
export async function fetchPrepared(request: FetchStageRequest): Promise<PreparedRepo> {
  const { repo, options, form, signal, onProgress } = request;
  const token = form.token.trim() === '' ? undefined : form.token.trim();
  if (form.fetchMode === 'text-only') {
    return prepareTextOnly(repo, options, {
      list: (target, inner) => listRepoTree(target, token, inner),
      readFile: (target, commit, path, inner) => fetchRawFile(target.owner, target.name, commit, path, inner),
      progress: { emit: onProgress },
      signal,
    });
  }
  return prepareRepository(
    { repo, options, token, signal },
    { source: new WorkerRepoSource(apiBaseUrl()), extractor: new TarGzExtractor(), progress: { emit: onProgress } },
  );
}
