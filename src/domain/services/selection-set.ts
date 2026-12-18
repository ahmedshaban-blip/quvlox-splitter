import type { RepoFile } from '../entities/repo-file.ts';
import { filterSpec, type FilterId } from './selection-filters.ts';

/**
 * What the user picked: the quick filters that are on, plus the files he set by
 * hand. A hand-set file wins over the filters, and the whole thing survives a
 * change of part size because it names paths, not positions.
 */
export interface SelectionState {
  readonly filters: readonly FilterId[];
  readonly overrides: ReadonlyMap<string, boolean>;
}

export const EMPTY_SELECTION: SelectionState = { filters: [], overrides: new Map<string, boolean>() };

export function isSelected(file: RepoFile, state: SelectionState): boolean {
  if (file.kind !== 'text') return false;
  const forced = state.overrides.get(file.path);
  if (forced !== undefined) return forced;
  return state.filters.every((id) => filterSpec(id).keeps(file));
}

/**
 * A filter is a bulk choice, so it rewrites the selection: hand ticks made
 * before it are dropped rather than fighting it.
 */
export function withFilter(state: SelectionState, id: FilterId): SelectionState {
  const filters = state.filters.includes(id)
    ? state.filters.filter((current) => current !== id)
    : [...state.filters, id];
  return { filters, overrides: new Map<string, boolean>() };
}

export function withPaths(state: SelectionState, paths: readonly string[], value: boolean): SelectionState {
  const overrides = new Map(state.overrides);
  for (const path of paths) overrides.set(path, value);
  return { filters: state.filters, overrides };
}

export function withoutFilters(state: SelectionState): SelectionState {
  return { filters: [], overrides: state.overrides };
}

export function everything(): SelectionState {
  return EMPTY_SELECTION;
}

export function textPaths(files: readonly RepoFile[]): string[] {
  return files.filter((file) => file.kind === 'text').map((file) => file.path);
}
