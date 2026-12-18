import { TarGzExtractor } from '../../data/archive/tar-extractor.ts';
import { WorkerRepoSource } from '../../data/github/worker-repo-source.ts';
import { createZip } from '../../data/zip/zip-writer.ts';
import { defaultSplitOptions } from '../../domain/entities/split-options.ts';
import type { RunProgress } from '../../domain/entities/run-progress.ts';
import { resolveLinkBranch } from '../../data/github/refs-client.ts';
import { parseRepoUrl } from '../../domain/services/repo-url-parser.ts';
import { apiBaseUrl } from '../config/api.ts';
import { sha256Hex } from '../../domain/services/hashing.ts';
import { splitRepository } from '../../domain/services/split-repository.ts';
import { ChunkSize } from '../../domain/values/chunk-size.ts';
import type { FormState, LogLine, SplitState } from './split-state.ts';
import { initialState } from './split-state.ts';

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

/** One state object, one notify loop: the react analogue of a Cubit. */
export class SplitCubit {
  private state: SplitState = initialState();
  private listeners = new Set<Listener>();
  private abort: AbortController | null = null;
  private linkTimer: ReturnType<typeof setTimeout> | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;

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
    if (this.state.status === 'running') return;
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
        ? `Branch ${match.branch} taken from the link. The folder ${match.subfolder} in the link is ignored for now; the whole repository is split.`
        : `Branch ${match.branch} taken from the link. You can change it.`
      : 'That link does not name a branch that exists. Pick one below.';
    this.set({
      status: 'idle',
      form: {
        ...this.state.form,
        branch: match ? match.branch : '',
        branchSource: match ? 'link' : null,
        branchNote: note,
      },
      error: null,
    });
  }

  cancel(): void {
    this.abort?.abort();
    this.abort = null;
    this.stopTicker();
    this.set({ status: 'idle', form: this.state.form, error: 'Run cancelled.' });
  }

  reset(): void {
    this.cancel();
    this.set({ status: 'idle', form: initialState().form, error: null });
  }

  private stopTicker(): void {
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
  }

  async start(): Promise<void> {
    if (this.state.status === 'running') return;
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
    const log: LogLine[] = [{ at: stamp(), text: `splitting ${parsed.ref.slug}` }];
    this.abort = new AbortController();
    this.set({ status: 'running', form, progress: { stage: 'fetching' }, log, startedAt, stageAt: startedAt, elapsedMs: 0 });
    this.ticker = setInterval(() => {
      if (this.state.status !== 'running') return;
      this.set({ ...this.state, elapsedMs: performance.now() - this.state.startedAt });
    }, 250);

    try {
      const result = await splitRepository(
        {
          repo: parsed.ref,
          options: {
            ...defaultSplitOptions(),
            chunk,
            include: splitList(form.include),
            exclude: splitList(form.exclude),
            libPrefix: '',
          },
          token: form.token.trim() === '' ? undefined : form.token.trim(),
          signal: this.abort.signal,
        },
        {
          source: new WorkerRepoSource(apiBaseUrl()),
          extractor: new TarGzExtractor(),
          progress: { emit: (progress) => this.onProgress(progress) },
        },
      );
      const zip = await createZip([...result.files].map(([name, text]) => ({ name, text })));
      const manifestHash = await sha256Hex(result.files.get('manifest.json') ?? '');
      this.stopTicker();
      this.set({ status: 'done', form, result, zip, manifestHash, elapsedMs: performance.now() - startedAt });
    } catch (error) {
      this.stopTicker();
      const message = (error as Error).message || 'The run failed.';
      if ((error as Error).name === 'AbortError') return;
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

function splitList(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter((item) => item !== '');
}
