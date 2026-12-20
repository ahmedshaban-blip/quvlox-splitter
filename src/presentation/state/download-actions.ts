import { buildMergedText } from '../../domain/services/build-merged-text.ts';
import { deliveredPathOf } from '../../domain/services/build-txt-files.ts';
import { downloadBytes } from '../services/download.ts';
import type { RunSession } from './run-session.ts';
import type { StateStore } from './state-store.ts';

/** The downloads that come straight from the selection, with no run behind them. */
export function downloadActions(store: StateStore, session: RunSession) {
  /** The merged .txt is built from the current selection, on demand, every time. */
  async function downloadMerged(): Promise<void> {
    const state = store.getState();
    if (state.status !== 'selecting' || !session.cache) return;
    const paths = [...state.view.selected];
    if (paths.length === 0) return;
    const cache = session.cache;
    const merged = await buildMergedText({
      meta: {
        repo: `https://github.com/${cache.repo.owner}/${cache.repo.name}`,
        branch: cache.repo.branch === 'HEAD' ? cache.prepared.snapshot.defaultBranch : cache.repo.branch,
        commit: cache.prepared.snapshot.commit,
        chunk: 0,
        source: `codeload.github.com/${cache.repo.slug}@${cache.prepared.snapshot.commit}`,
      },
      files: cache.prepared.files,
      entries: cache.prepared.entries,
      chosen: paths,
      now: new Date(),
    });
    downloadBytes(merged.fileName, merged.bytes, 'text/plain;charset=utf-8');
  }

  /** One file on its own, as its .txt, without waiting for the zip. */
  function downloadFile(path: string): void {
    if (!session.cache) return;
    const entry = session.cache.prepared.entries.find((file) => file.path === path);
    if (!entry) return;
    const name = deliveredPathOf(path, session.naming);
    downloadBytes(name, entry.bytes, session.naming === 'convert' ? 'text/plain;charset=utf-8' : 'application/octet-stream');
  }

  return { downloadMerged, downloadFile };
}
