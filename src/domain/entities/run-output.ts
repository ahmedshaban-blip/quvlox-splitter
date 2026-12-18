import type { FileInfo, Section } from './source-file.ts';
import type { PartRecord, PartSummary, Verification } from './records.ts';

export interface RunOutput {
  readonly files: ReadonlyMap<string, string>;
  readonly partNames: readonly string[];
  readonly parts: readonly PartSummary[];
  readonly records: readonly PartRecord[];
  readonly sections: readonly Section[];
  readonly fileInfo: readonly FileInfo[];
  readonly included: readonly string[];
  readonly verification: Verification;
  readonly commit: string;
  readonly defaultBranch: string;
  readonly chars: number;
  readonly bytes: number;
  readonly filesScanned: number;
  readonly binarySkipped: number;
}
