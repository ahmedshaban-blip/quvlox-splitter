import type { StateStore } from './state-store.ts';

/** The abort handle and the elapsed-time ticker of the run in flight. */
export function runControl(store: StateStore) {
  let abort: AbortController | null = null;
  let ticker: ReturnType<typeof setInterval> | null = null;

  function stopTicker(): void {
    if (ticker) clearInterval(ticker);
    ticker = null;
  }

  function startTicker(): void {
    stopTicker();
    ticker = setInterval(() => {
      const state = store.getState();
      if (state.status !== 'running') return;
      store.set({ ...state, elapsedMs: performance.now() - state.startedAt });
    }, 250);
  }

  function begin(): AbortController {
    abort = new AbortController();
    return abort;
  }

  /** Ends whatever is in flight, if anything is. */
  function abortRun(): void {
    abort?.abort();
    abort = null;
    stopTicker();
  }

  /** The run finished on its own: stop the clock, keep the handle for a late cancel. */
  function finish(): void {
    stopTicker();
  }

  return { begin, abortRun, finish, startTicker, stopTicker };
}

export type RunControl = ReturnType<typeof runControl>;
