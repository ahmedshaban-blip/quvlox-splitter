import { useSyncExternalStore } from 'react';
import { SplitCubit } from './split-cubit.ts';

export const splitCubit = new SplitCubit();

export function useSplit() {
  const state = useSyncExternalStore(splitCubit.subscribe, splitCubit.getState, splitCubit.getState);
  return { state, cubit: splitCubit };
}
