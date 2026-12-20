import type { RunProgress } from '../../domain/entities/run-progress.ts';
import type { FormState } from './form-state.ts';

export interface LogLine {
  readonly at: string;
  readonly text: string;
}

/** The progress screen: one run in flight, with its own clock and log. */
export type RunningState = {
  readonly status: 'running';
  readonly form: FormState;
  readonly progress: RunProgress;
  readonly log: readonly LogLine[];
  readonly startedAt: number;
  readonly stageAt: number;
  readonly elapsedMs: number;
};
