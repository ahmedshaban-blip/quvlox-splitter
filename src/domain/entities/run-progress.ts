export type RunStage = 'fetching' | 'extracting' | 'filtering' | 'splitting' | 'verifying' | 'manifest' | 'done';

export interface RunProgress {
  readonly stage: RunStage;
  readonly message?: string;
  readonly filesScanned?: number;
  readonly textFiles?: number;
  readonly binarySkipped?: number;
  readonly partsWritten?: number;
  readonly partsTotal?: number;
  readonly currentPath?: string;
  readonly charsPacked?: number;
}
