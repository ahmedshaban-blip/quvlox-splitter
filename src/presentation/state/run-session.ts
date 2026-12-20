import { EMPTY_SELECTION, type SelectionState } from '../../domain/services/selection-set.ts';
import type { TxtNaming } from '../../domain/entities/txt-file.ts';
import type { RunMode } from './select-state.ts';
import type { PreparedCache } from './select-model.ts';

/**
 * What the app keeps between screens and cannot put in the state: the tarball it
 * already decoded, the live selection, and the two output choices.
 */
export interface RunSession {
  cache: PreparedCache | null;
  selection: SelectionState;
  mode: RunMode;
  naming: TxtNaming;
}

export function newSession(): RunSession {
  return { cache: null, selection: EMPTY_SELECTION, mode: 'split', naming: 'convert' };
}

/** Forgets the fetched repository and every choice made about it. */
export function clearSession(session: RunSession): void {
  session.cache = null;
  session.selection = EMPTY_SELECTION;
  session.mode = 'split';
  session.naming = 'convert';
}
