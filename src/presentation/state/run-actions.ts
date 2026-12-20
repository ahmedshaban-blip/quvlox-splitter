import type { RunProgress } from '../../domain/entities/run-progress.ts';
import { parseRepoUrl } from '../../domain/services/repo-url-parser.ts';
import { ChunkSize } from '../../domain/values/chunk-size.ts';
import { fetchPrepared } from './fetch-stage.ts';
import { runStage } from './run-stage.ts';
import { allChosen } from './selection-actions.ts';
import { buildSelectState, cacheRepository } from './select-model.ts';
import { describe, stamp } from './progress-log.ts';
import { fetchOptions, packOptions } from './run-options.ts';
import type { LogLine } from './run-state.ts';
import type { RunSession } from './run-session.ts';
import type { RunControl } from './run-control.ts';
import type { StateStore } from './state-store.ts';

/** The two runs: fetching the repository, then packing what was ticked. */
export function runActions(store: StateStore, session: RunSession, control: RunControl) {
  function onProgress(progress: RunProgress): void {
    const state = store.getState();
    if (state.status !== 'running') return;
    const now = performance.now();
    store.set({
      ...state,
      progress,
      stageAt: now,
      log: [...state.log, { at: stamp(), text: describe(progress) }].slice(-8),
    });
  }

  async function start(): Promise<void> {
    const opening = store.getState();
    if (opening.status !== 'idle' && opening.status !== 'failed') return;
    const form = opening.form;
    let parsed;
    try {
      parsed = parseRepoUrl(form.repoUrl, form.branch);
    } catch (error) {
      store.set({ status: 'idle', form, error: (error as Error).message });
      return;
    }
    let chunk: ChunkSize;
    try {
      chunk = ChunkSize.fromKilobytes(Number(form.chunkKb.replace(/[^0-9.]/g, '')));
    } catch (error) {
      store.set({ status: 'idle', form, error: (error as Error).message });
      return;
    }

    const startedAt = performance.now();
    const log: LogLine[] = [{ at: stamp(), text: `fetching ${parsed.ref.slug}` }];
    const abort = control.begin();
    store.set({ status: 'running', form, progress: { stage: 'fetching' }, log, startedAt, stageAt: startedAt, elapsedMs: 0 });
    control.startTicker();

    try {
      const prepared = await fetchPrepared({
        repo: parsed.ref,
        options: fetchOptions(form, chunk),
        form,
        signal: abort.signal,
        onProgress,
      });
      control.finish();
      session.cache = cacheRepository(parsed.ref, prepared);
      session.selection = allChosen();
      store.set(buildSelectState(session.cache, form, session.selection, session.mode, session.naming, null));
    } catch (error) {
      control.finish();
      if ((error as Error).name === 'AbortError') return;
      store.set({ status: 'failed', form, error: (error as Error).message || 'The run failed.' });
    }
  }

  async function run(): Promise<void> {
    const opening = store.getState();
    if (opening.status !== 'selecting' || !session.cache) return;
    const form = opening.form;
    const selection = opening.selection;
    const paths = [...opening.view.selected];
    const startedAt = performance.now();
    const log: LogLine[] = [{ at: stamp(), text: `packing ${paths.length} of ${opening.repo.textFiles} files` }];
    // Packing has no abort signal of its own; the handle still lets cancel stop the clock.
    control.begin();
    store.set({ status: 'running', form, progress: { stage: 'splitting' }, log, startedAt, stageAt: startedAt, elapsedMs: 0 });
    control.startTicker();

    try {
      const output = await runStage({
        prepared: session.cache.prepared,
        repo: session.cache.repo,
        options: packOptions(form),
        mode: session.mode === 'zip' ? 'zip' : 'split',
        naming: session.naming,
        paths,
        onProgress,
      });
      control.finish();
      if (output.mode === 'zip') {
        store.set({
          status: 'done',
          form,
          mode: 'zip',
          txt: output.txt,
          zip: output.zip,
          manifestHash: output.manifestHash,
          elapsedMs: performance.now() - startedAt,
        });
        return;
      }
      store.set({
        status: 'done',
        form,
        mode: 'split',
        result: output.result,
        zip: output.zip,
        manifestHash: output.manifestHash,
        elapsedMs: performance.now() - startedAt,
      });
    } catch (error) {
      control.finish();
      if ((error as Error).name === 'AbortError') return;
      const message = (error as Error).message || 'The run failed.';
      if (session.cache) {
        store.set(buildSelectState(session.cache, form, selection, session.mode, session.naming, message));
        return;
      }
      store.set({ status: 'failed', form, error: message });
    }
  }

  return { start, run, onProgress };
}
