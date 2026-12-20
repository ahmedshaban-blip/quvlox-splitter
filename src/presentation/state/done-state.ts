import type { RunOutput } from '../../domain/entities/run-output.ts';
import type { TxtBuild } from '../../domain/entities/txt-file.ts';
import type { FormState } from './form-state.ts';

/** The results screen for numbered parts. */
export type SplitDoneState = {
  readonly status: 'done';
  readonly form: FormState;
  readonly mode: 'split';
  readonly result: RunOutput;
  readonly zip: Uint8Array;
  readonly manifestHash: string;
  readonly elapsedMs: number;
};

/** The results screen for one file each, as a zip of .txt files. */
export type TxtDoneState = {
  readonly status: 'done';
  readonly form: FormState;
  readonly mode: 'zip';
  readonly txt: TxtBuild;
  readonly zip: Uint8Array;
  readonly manifestHash: string;
  readonly elapsedMs: number;
};
