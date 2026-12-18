import type { FileInfo, Section } from '../entities/source-file.ts';
import type { RunOutput } from '../entities/run-output.ts';
import type { PartRecord, PartSummary, Verification } from '../entities/records.ts';

export interface OutputInput {
  readonly files: Map<string, string>;
  readonly parts: readonly PartSummary[];
  readonly libParts: readonly PartSummary[];
  readonly records: readonly PartRecord[];
  readonly sections: readonly Section[];
  readonly fileInfo: readonly FileInfo[];
  readonly included: readonly string[];
  readonly verification: Verification;
  readonly commit: string;
  readonly defaultBranch: string;
  readonly chars: number;
  readonly filesScanned: number;
  readonly binarySkipped: number;
}

export function buildRunOutput(input: OutputInput): RunOutput {
  return {
    files: input.files,
    partNames: [...input.parts.map((part) => part.file), ...input.libParts.map((part) => part.file)],
    parts: input.parts,
    records: input.records,
    sections: input.sections,
    fileInfo: input.fileInfo,
    included: input.included,
    verification: input.verification,
    commit: input.commit,
    defaultBranch: input.defaultBranch,
    chars: input.chars,
    bytes: input.fileInfo.reduce((sum, info) => sum + info.bytes, 0),
    filesScanned: input.filesScanned,
    binarySkipped: input.binarySkipped,
  };
}
