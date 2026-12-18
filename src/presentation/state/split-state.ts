import type { RunOutput } from '../../domain/entities/run-output.ts';
import type { RunProgress } from '../../domain/entities/run-progress.ts';

export interface FormState {
  readonly repoUrl: string;
  readonly branch: string;
  readonly chunkKb: string;
  readonly include: string;
  readonly exclude: string;
  readonly token: string;
  readonly showToken: boolean;
  /** Where the branch value came from, so the field can say so. */
  readonly branchSource: 'typed' | 'link' | null;
  readonly branchNote: string | null;
}

export interface LogLine {
  readonly at: string;
  readonly text: string;
}

export type SplitState =
  | { readonly status: 'idle'; readonly form: FormState; readonly error: string | null }
  | {
      readonly status: 'running';
      readonly form: FormState;
      readonly progress: RunProgress;
      readonly log: readonly LogLine[];
      readonly startedAt: number;
      readonly stageAt: number;
      readonly elapsedMs: number;
    }
  | {
      readonly status: 'done';
      readonly form: FormState;
      readonly result: RunOutput;
      readonly zip: Uint8Array;
      readonly manifestHash: string;
      readonly elapsedMs: number;
    }
  | { readonly status: 'failed'; readonly form: FormState; readonly error: string };

export function initialForm(): FormState {
  return {
    repoUrl: '',
    branch: '',
    chunkKb: '150',
    include: '',
    exclude: '',
    token: '',
    showToken: false,
    branchSource: null,
    branchNote: null,
  };
}

export function initialState(): SplitState {
  return { status: 'idle', form: initialForm(), error: null };
}
