import type { TreeNode } from '../../domain/entities/file-tree.ts';
import type { FilterId } from '../../domain/services/selection-filters.ts';
import type { TxtNaming } from '../../domain/entities/txt-file.ts';
import type { SelectionState } from '../../domain/services/selection-set.ts';
import { allChosen, filtered, noneChosen, toggledNode, withPathsChosen } from './selection-actions.ts';
import { buildSelectState } from './select-model.ts';
import type { RunMode } from './select-state.ts';
import type { RunSession } from './run-session.ts';
import type { StateStore } from './state-store.ts';

/** Everything the select screen can change, each one recomputed from the selection. */
export function selectActions(store: StateStore, session: RunSession) {
  function refresh(selection: SelectionState, error: string | null = null): void {
    const state = store.getState();
    if (!session.cache || state.status !== 'selecting') return;
    session.selection = selection;
    store.set(buildSelectState(session.cache, state.form, selection, session.mode, session.naming, error));
  }

  function setMode(mode: RunMode): void {
    const state = store.getState();
    if (state.status !== 'selecting' || !session.cache) return;
    session.mode = mode;
    store.set(buildSelectState(session.cache, state.form, session.selection, mode, session.naming, null));
  }

  function setNaming(naming: TxtNaming): void {
    const state = store.getState();
    if (state.status !== 'selecting' || !session.cache) return;
    session.naming = naming;
    store.set(buildSelectState(session.cache, state.form, session.selection, session.mode, naming, null));
  }

  function toggleFilter(id: FilterId): void {
    const state = store.getState();
    if (state.status !== 'selecting') return;
    refresh(filtered(state.selection, id));
  }

  function toggleNode(node: TreeNode): void {
    const state = store.getState();
    if (state.status !== 'selecting') return;
    const next = toggledNode(state.selection, node, state.view.counts);
    if (next) refresh(next);
  }

  /** Ticks or clears many files in one state update, for a bulk search result. */
  function selectPaths(paths: readonly string[], value: boolean): void {
    const state = store.getState();
    if (state.status !== 'selecting') return;
    const next = withPathsChosen(state.selection, paths, value);
    if (next) refresh(next);
  }

  function selectAll(): void {
    const state = store.getState();
    if (state.status !== 'selecting') return;
    refresh(allChosen());
  }

  function selectNone(): void {
    const state = store.getState();
    if (state.status !== 'selecting') return;
    refresh(noneChosen(state.files));
  }

  function setChunk(chunkKb: string): void {
    const state = store.getState();
    if (state.status !== 'selecting' || !session.cache) return;
    store.set(buildSelectState(session.cache, { ...state.form, chunkKb }, session.selection, session.mode, session.naming, null));
  }

  /** Back to the same fetched run, so a new selection needs no second fetch. */
  function again(): void {
    const state = store.getState();
    if (!session.cache) {
      store.set({ status: 'idle', form: state.form, error: null });
      return;
    }
    store.set(buildSelectState(session.cache, state.form, session.selection, session.mode, session.naming, null));
  }

  return { setMode, setNaming, toggleFilter, toggleNode, selectPaths, selectAll, selectNone, setChunk, again };
}
