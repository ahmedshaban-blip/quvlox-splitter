import type { FileInfo } from '../entities/source-file.ts';
import type { FetchMode } from '../values/fetch-mode.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import type { PartRecord, PartSummary, Verification } from '../entities/records.ts';
import { buildBinaryList, buildSummary } from './run-text-files.ts';
import { buildManifest, stamp, type ChoiceExclusion } from './manifest-json.ts';
import { buildManifestMarkdown } from './manifest-markdown.ts';

export interface RunFilesInput {
  readonly meta: RunMeta;
  readonly records: readonly PartRecord[];
  readonly parts: readonly PartSummary[];
  readonly fullParts: readonly PartSummary[];
  readonly libParts: readonly PartSummary[];
  readonly binary: readonly { readonly path: string; readonly bytes: number }[];
  readonly skipped: readonly { readonly path: string; readonly reason: string }[];
  readonly fileInfo: readonly FileInfo[];
  readonly verification: Verification;
  readonly verifySets: readonly { readonly label: string; readonly paths: readonly string[] }[];
  readonly included: readonly string[];
  readonly chars: number;
  readonly excludedByChoice?: ChoiceExclusion;
  readonly fetchMode?: FetchMode;
  readonly now: Date;
}

/** Every non-part file the run produces, in the script's exact shapes. */
export function buildRunFiles(input: RunFilesInput): Map<string, string> {
  const manifest = buildManifest({
    meta: input.meta,
    records: input.records,
    parts: input.parts,
    binary: input.binary,
    skipped: input.skipped,
    fileInfo: input.fileInfo,
    verification: input.verification,
    verifySets: input.verifySets,
    tool: 'quvlox-splitter 2.0',
    generatedAt: stamp(input.now),
    excludedByChoice: input.excludedByChoice,
    fetchMode: input.fetchMode,
  });

  const files = new Map<string, string>();
  files.set('binary-files.txt', buildBinaryList(input.binary));
  files.set('manifest.json', JSON.stringify(manifest, null, 2));
  files.set('manifest.md', buildManifestMarkdown({
    meta: input.meta,
    records: input.records,
    parts: input.parts,
    binary: input.binary,
    skipped: input.skipped,
    fileInfo: input.fileInfo,
    verification: input.verification,
    excludedByChoice: input.excludedByChoice,
    fetchMode: input.fetchMode,
  }));
  files.set('summary.txt', buildSummary({
    meta: input.meta,
    included: input.included,
    chars: input.chars,
    binaryCount: input.binary.length,
    skippedCount: input.skipped.length,
    parts: input.fullParts,
    libParts: input.libParts,
    verification: input.verification,
    crlfFiles: input.fileInfo.filter((info) => info.crlf).length,
    splitFiles: new Set(input.records.filter((record) => record.split).map((record) => record.path)).size,
    excludedByChoice: input.excludedByChoice,
    fetchMode: input.fetchMode,
  }));
  return files;
}
