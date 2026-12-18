import type { RunProgress } from '../entities/run-progress.ts';

export interface ProgressSink {
  emit(progress: RunProgress): void;
}
