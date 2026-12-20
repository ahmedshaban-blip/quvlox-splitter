import { defaultSplitOptions } from '../../domain/entities/split-options.ts';
import type { RunProgress } from '../../domain/entities/run-progress.ts';
import { resolveLinkBranch } from '../../data/github/refs-client.ts';
import { parseRepoUrl } from '../../domain/services/repo-url-parser.ts';
import { apiBaseUrl } from '../config/api.ts';
import { deliveredPathOf } from '../../domain/services/build-txt-files.ts';
import { fetchPrepared } from './fetch-stage.ts';
import { runStage } from './run-stage.ts';
import { EMPTY_SELECTION, everything, textPaths, withFilter, withPaths, type SelectionState } from '../../domain/services/selection-set.ts';
import { pathsUnder } from '../../domain/services/file-tree.ts';
import type { TreeNode } from '../../domain/entities/file-tree.ts';
import type { FilterId } from '../../domain/services/selection-filters.ts';
import { ChunkSize } from '../../domain/values/chunk-size.ts';
import { buildMergedText } from '../../domain/services/build-merged-text.ts';
import type { TxtNaming } from '../../domain/entities/txt-file.ts';
import { downloadBytes } from '../services/download.ts';
import type { FormState, LogLine, RunMode, SplitState } from './split-state.ts';
import { initialState } from './split-state.ts';
import { buildSelectState, cacheRepository, chunkChars, type PreparedCache } from './select-model.ts';

type Listener = (state: SplitState) => void;

function stamp(): string {
  return new Date().toLocaleTimeString('en-GB', { hour12: false });
}

function describe(progress: RunProgress): string {
  switch (progress.stage) {
    case 'fetching': return `fetching ${progress.message ?? 'tarball'}`;
    case 'extracting': return 'expanding archive';
    case 'filtering': return `${progress.filesScanned ?? 0} files · ${progress.textFiles ?? 0} text · ${progress.binarySkipped ?? 0} binary`;
    case 'splitting': return 'packing parts';
    case 'verifying': return `verifying ${progress.partsWritten ?? 0} parts`;
    case 'manifest': return 'writing manifest';
    default: return 'done';
  }
}

function splitList(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter((item) => item !== '');
}

/** One state object, one notify loop: the react analogue of a Cubit. */
export class SplitCubit {
  private state: SplitState = initialState();
  private listeners = new Set<Listener>();
  private abort: AbortController | null = null;
  private linkTimer: ReturnType<typeof setTimeout> | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private cache: PreparedCache | null = null;
  private selection: SelectionState = EMPTY_SELECTION;
  private mode: RunMode = 'split';
  private naming: TxtNaming = 'convert';

  getState = (): SplitState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(state: SplitState): void {
    this.state = state;
    for (const listener of this.listeners) listener(state);
  }

  updateForm(patch: Partial<FormState>): void {
    if (this.state.status !== 'idle' && this.state.status !== 'failed') return;
    const next = { ...this.state.form, ...patch };
    if (patch.branch !== undefined) {
      next.branchSource = 'typed';
      next.branchNote = null;
    }
    this.set({ status: 'idle', form: next, error: null });
    if (patch.repoUrl !== undefined) this.scheduleLinkResolve(next.repoUrl);
  }

  /** A /tree/ link names a branch only if the repo agrees; check the ladder. */
  private scheduleLinkResolve(repoUrl: string): void {
    if (this.linkTimer) clearTimeout(this.linkTimer);
    this.linkTimer = setTimeout(() => void this.resolveFromLink(repoUrl), 500);
  }

  private async resolveFromLink(repoUrl: string): Promise<void> {
    let parsed;
    try {
      parsed = parseRepoUrl(repoUrl, '');
    } catch {
      return;
    }
    if (parsed.branchCandidates.length === 0) return;
    if (this.state.status !== 'idle') return;
    const match = await resolveLinkBranch(
      apiBaseUrl(),
      parsed.ref.owner,
      parsed.ref.name,
      parsed.branchCandidates,
      parsed.treeRemainder,
      this.state.form.token.trim() || undefined,
    );
    if (this.state.status !== 'idle' || this.state.form.repoUrl !== repoUrl) return;
    const note = match
      ? match.subfolder
        ? `Branch ${match.branch} taken from the link. The path ${match.subfolder} in the link is ignored for now; the whole repository is split.`
        : `Branch ${match.branch} taken from the link. You can change it.`
      : 'That link does not name a branch that exists. Pick one below.';
    this.set({
      status: 'idle',
      form: { ...this.state.form, branch: match ? match.branch : '', branchSource: match ? 'link' : null, branchNote: note },
      error: null,
    });
  }

  private stopTicker(): void {
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
  }

  private startTicker(): void {
    this.stopTicker();
    this.ticker = setInterval(() => {
      if (this.state.status !== 'running') return;
      this.set({ ...this.state, elapsedMs: performance.now() - this.state.startedAt });
    }, 250);
  }

  cancel(): void {
    this.abort?.abort();
    this.abort = null;
    this.stopTicker();
    const form = this.state.form;
    if (this.cache) {
      this.set(buildSelectState(this.cache, form, this.selection, this.mode, this.naming, 'Run cancelled.'));
      return;
    }
    this.set({ status: 'idle', form, error: 'Run cancelled.' });
  }

  reset(): void {
    this.abort?.abort();
    this.abort = null;
    this.stopTicker();
    this.cache = null;
    this.selection = EMPTY_SELECTION;
    this.mode = 'split';
    this.naming = 'convert';
    this.set({ status: 'idle', form: initialState().form, error: null });
  }

  /** Back to the form, keeping what was typed; the tarball is dropped. */
  back(): void {
    this.abort?.abort();
    this.abort = null;
    this.stopTicker();
    this.cache = null;
    this.set({ status: 'idle', form: this.state.form, error: null });
  }

  private refresh(selection: SelectionState, error: string | null = null): void {
    if (!this.cache || this.state.status !== 'selecting') return;
    this.selection = selection;
    this.set(buildSelectState(this.cache, this.state.form, selection, this.mode, this.naming, error));
  }

  setMode(mode: RunMode): void {
    if (this.state.status !== 'selecting' || !this.cache) return;
    this.mode = mode;
    this.set(buildSelectState(this.cache, this.state.form, this.selection, mode, this.naming, null));
  }

  setNaming(naming: TxtNaming): void {
    if (this.state.status !== 'selecting' || !this.cache) return;
    this.naming = naming;
    this.set(buildSelectState(this.cache, this.state.form, this.selection, this.mode, naming, null));
  }

  /** The merged .txt is built from the current selection, on demand, every time. */
  async downloadMerged(): Promise<void> {
    if (this.state.status !== 'selecting' || !this.cache) return;
    const paths = [...this.state.view.selected];
    if (paths.length === 0) return;
    const merged = await buildMergedText({
      meta: {
        repo: `https://github.com/${this.cache.repo.owner}/${this.cache.repo.name}`,
        branch: this.cache.repo.branch === 'HEAD' ? this.cache.prepared.snapshot.defaultBranch : this.cache.repo.branch,
        commit: this.cache.prepared.snapshot.commit,
        chunk: 0,
        source: `codeload.github.com/${this.cache.repo.slug}@${this.cache.prepared.snapshot.commit}`,
      },
      files: this.cache.prepared.files,
      entries: this.cache.prepared.entries,
      chosen: paths,
      now: new Date(),
    });
    downloadBytes(merged.fileName, merged.bytes, 'text/plain;charset=utf-8');
  }

  /** Back to the same fetched run, so a new selection needs no second fetch. */
  again(): void {
    if (!this.cache) {
      this.set({ status: 'idle', form: this.state.form, error: null });
      return;
    }
    this.set(buildSelectState(this.cache, this.state.form, this.selection, this.mode, this.naming, null));
  }

  /** One file on its own, as its .txt, without waiting for the zip. */
  downloadFile(path: string): void {
    if (!this.cache) return;
    const entry = this.cache.prepared.entries.find((file) => file.path === path);
    if (!entry) return;
    const name = deliveredPathOf(path, this.naming);
    downloadBytes(name, entry.bytes, this.naming === 'convert' ? 'text/plain;charset=utf-8' : 'application/octet-stream');
  }

  toggleFilter(id: FilterId): void {
    if (this.state.status !== 'selecting') return;
    this.refresh(withFilter(this.state.selection, id));
  }

  toggleNode(node: TreeNode): void {
    if (this.state.status !== 'selecting') return;
    const count = this.state.view.counts.get(node.path);
    const allOn = count !== undefined && count.total > 0 && count.on === count.total;
    const paths = node.dir ? pathsUnder(node) : node.file && node.file.kind === 'text' ? [node.file.path] : [];
    this.refresh(withPaths(this.state.selection, paths, !allOn));
  }

  /** Ticks or clears many files in one state update, for a bulk search result. */
  selectPaths(paths: readonly string[], value: boolean): void {
    if (this.state.status !== 'selecting' || paths.length === 0) return;
    this.refresh(withPaths(this.state.selection, paths, value));
  }

  selectAll(): void {
    if (this.state.status !== 'selecting') return;
    this.refresh(everything());
  }

  selectNone(): void {
    if (this.state.status !== 'selecting') return;
    this.refresh(withPaths(everything(), textPaths(this.state.files), false));
  }

  setChunk(chunkKb: string): void {
    if (this.state.status !== 'selecting' || !this.cache) return;
    this.set(buildSelectState(this.cache, { ...this.state.form, chunkKb }, this.selection, this.mode, this.naming, null));
  }

  async start(): Promise<void> {
    if (this.state.status !== 'idle' && this.state.status !== 'failed') return;
    const form = this.state.form;
    let parsed;
    try {
      parsed = parseRepoUrl(form.repoUrl, form.branch);
    } catch (error) {
      this.set({ status: 'idle', form, error: (error as Error).message });
      return;
    }
    let chunk: ChunkSize;
    try {
      chunk = ChunkSize.fromKilobytes(Number(form.chunkKb.replace(/[^0-9.]/g, '')));
    } catch (error) {
      this.set({ status: 'idle', form, error: (error as Error).message });
      return;
    }

    const startedAt = performance.now();
    const log: LogLine[] = [{ at: stamp(), text: `fetching ${parsed.ref.slug}` }];
    this.abort = new AbortController();
    this.set({ status: 'running', form, progress: { stage: 'fetching' }, log, startedAt, stageAt: startedAt, elapsedMs: 0 });
    this.startTicker();
    const options = {
      ...defaultSplitOptions(),
      chunk,
      include: splitList(form.include),
      exclude: splitList(form.exclude),
      libPrefix: '',
    };

    try {
      const prepared = await fetchPrepared({
        repo: parsed.ref,
        options,
        form,
        signal: this.abort.signal,
        onProgress: (progress) => this.onProgress(progress),
      });
      this.stopTicker();
      this.cache = cacheRepository(parsed.ref, prepared);
      this.selection = everything();
      this.set(buildSelectState(this.cache, form, this.selection, this.mode, this.naming, null));
    } catch (error) {
      this.stopTicker();
      if ((error as Error).name === 'AbortError') return;
      this.set({ status: 'failed', form, error: (error as Error).message || 'The run failed.' });
    }
  }

  async run(): Promise<void> {
    if (this.state.status !== 'selecting' || !this.cache) return;
    const form = this.state.form;
    const selection = this.state.selection;
    const paths = [...this.state.view.selected];
    const startedAt = performance.now();
    const log: LogLine[] = [{ at: stamp(), text: `packing ${paths.length} of ${this.state.repo.textFiles} files` }];
    this.abort = new AbortController();
    this.set({ status: 'running', form, progress: { stage: 'splitting' }, log, startedAt, stageAt: startedAt, elapsedMs: 0 });
    this.startTicker();

    try {
      const options = {
        ...defaultSplitOptions(),
        chunk: ChunkSize.fromChars(chunkChars(form)),
        include: splitList(form.include),
        exclude: splitList(form.exclude),
        libPrefix: '',
      };
      const output = await runStage({
        prepared: this.cache.prepared,
        repo: this.cache.repo,
        options,
        mode: this.mode === 'zip' ? 'zip' : 'split',
        naming: this.naming,
        paths,
        onProgress: (progress) => this.onProgress(progress),
      });
      this.stopTicker();
      if (output.mode === 'zip') {
        this.set({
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
      this.set({
        status: 'done',
        form,
        mode: 'split',
        result: output.result,
        zip: output.zip,
        manifestHash: output.manifestHash,
        elapsedMs: performance.now() - startedAt,
      });
    } catch (error) {
      this.stopTicker();
      if ((error as Error).name === 'AbortError') return;
      const message = (error as Error).message || 'The run failed.';
      if (this.cache) {
        this.set(buildSelectState(this.cache, form, selection, this.mode, this.naming, message));
        return;
      }
      this.set({ status: 'failed', form, error: message });
    }
  }

  private onProgress(progress: RunProgress): void {
    if (this.state.status !== 'running') return;
    const now = performance.now();
    this.set({
      ...this.state,
      progress,
      stageAt: now,
      log: [...this.state.log, { at: stamp(), text: describe(progress) }].slice(-8),
    });
  }
}
