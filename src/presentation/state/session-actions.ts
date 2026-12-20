import { initialForm } from './form-state.ts';
import { buildSelectState } from './select-model.ts';
import { clearSession, type RunSession } from './run-session.ts';
import type { RunControl } from './run-control.ts';
import type { StateStore } from './state-store.ts';

/** Leaving a screen: cancelling a run, starting over, or stepping back to the form. */
export function sessionActions(store: StateStore, session: RunSession, control: RunControl) {
  function cancel(): void {
    control.abortRun();
    const form = store.getState().form;
    if (session.cache) {
      store.set(buildSelectState(session.cache, form, session.selection, session.mode, session.naming, 'Run cancelled.'));
      return;
    }
    store.set({ status: 'idle', form, error: 'Run cancelled.' });
  }

  function reset(): void {
    control.abortRun();
    clearSession(session);
    store.set({ status: 'idle', form: initialForm(), error: null });
  }

  /** Back to the form, keeping what was typed; the tarball is dropped. */
  function back(): void {
    control.abortRun();
    session.cache = null;
    store.set({ status: 'idle', form: store.getState().form, error: null });
  }

  return { cancel, reset, back };
}
