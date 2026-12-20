import { createZip } from '../../data/zip/zip-writer.ts';
import type { RunProgress } from '../../domain/entities/run-progress.ts';
import type { TxtBuild, TxtNaming } from '../../domain/entities/txt-file.ts';
import type { SplitOptions } from '../../domain/entities/split-options.ts';
import { buildTxtFiles } from '../../domain/services/build-txt-files.ts';
import { sha256Hex } from '../../domain/services/hashing.ts';
import { splitPrepared } from '../../domain/services/split-prepared.ts';
import type { RunOutput } from '../../domain/entities/run-output.ts';
import type { RepoRef } from '../../domain/values/repo-ref.ts';
import type { PreparedRepo } from '../../domain/services/prepare-repository.ts';
import type { RunMode } from './select-state.ts';

export interface RunStageRequest {
  readonly prepared: PreparedRepo;
  readonly repo: RepoRef;
  readonly options: SplitOptions;
  readonly mode: Exclude<RunMode, 'merged'>;
  readonly naming: TxtNaming;
  readonly paths: readonly string[];
  readonly onProgress: (progress: RunProgress) => void;
}

export type RunStageOutput =
  | { readonly mode: 'zip'; readonly txt: TxtBuild; readonly zip: Uint8Array; readonly manifestHash: string }
  | { readonly mode: 'split'; readonly result: RunOutput; readonly zip: Uint8Array; readonly manifestHash: string };

/** Turns a fetched repository plus a selection into the files the results screen shows. */
export async function runStage(request: RunStageRequest): Promise<RunStageOutput> {
  const { prepared, repo, options, mode, naming, paths, onProgress } = request;
  if (mode === 'zip') {
    const txt = await buildTxtFiles({
      meta: {
        repo: `https://github.com/${repo.owner}/${repo.name}`,
        branch: repo.branch === 'HEAD' ? prepared.snapshot.defaultBranch : repo.branch,
        commit: prepared.snapshot.commit,
        chunk: 0,
        source: `codeload.github.com/${repo.slug}@${prepared.snapshot.commit}`,
      },
      files: prepared.files,
      entries: prepared.entries,
      chosen: paths,
      naming,
      now: new Date(),
    });
    const zip = await createZip([
      ...[...txt.contents].map(([name, bytes]) => ({ name, bytes })),
      { name: 'manifest.json', text: txt.manifestJson },
      { name: 'manifest.md', text: txt.manifestMarkdown },
    ]);
    return { mode: 'zip', txt, zip, manifestHash: await sha256Hex(txt.manifestJson) };
  }
  const result = await splitPrepared(prepared, { repo, options, choice: { paths } }, { progress: { emit: onProgress } });
  const zip = await createZip([...result.files].map(([name, text]) => ({ name, text })));
  return { mode: 'split', result, zip, manifestHash: await sha256Hex(result.files.get('manifest.json') ?? '') };
}
