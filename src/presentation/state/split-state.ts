import { initialForm } from './form-state.ts';
import type { FailedState, IdleState } from './input-state.ts';
import type { SelectScreenState } from './select-state.ts';
import type { RunningState } from './run-state.ts';
import type { SplitDoneState, TxtDoneState } from './done-state.ts';

/**
 * One state object, one notify loop: the react analogue of a Cubit. Each screen
 * owns its own slice, so a screen only ever reads the branch it renders.
 */
export type SplitState =
  | IdleState
  | SelectScreenState
  | RunningState
  | SplitDoneState
  | TxtDoneState
  | FailedState;

export function initialState(): SplitState {
  return { status: 'idle', form: initialForm(), error: null };
}
