import type { FormState } from './form-state.ts';

/** The input screen, waiting for a repository. */
export type IdleState = {
  readonly status: 'idle';
  readonly form: FormState;
  readonly error: string | null;
};

/** The same screen after a run was refused, with the reason on it. */
export type FailedState = {
  readonly status: 'failed';
  readonly form: FormState;
  readonly error: string;
};
