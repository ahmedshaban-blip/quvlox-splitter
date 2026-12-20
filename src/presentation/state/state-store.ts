import type { SplitState } from './split-state.ts';
import { initialState } from './split-state.ts';

export type Listener = (state: SplitState) => void;

/** One state object and one notify loop: the react analogue of a Cubit. */
export class StateStore {
  private state: SplitState = initialState();
  private listeners = new Set<Listener>();

  getState = (): SplitState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set = (state: SplitState): void => {
    this.state = state;
    for (const listener of this.listeners) listener(state);
  };
}
