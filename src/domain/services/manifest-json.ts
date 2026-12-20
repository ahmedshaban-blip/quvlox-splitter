import type { FileInfo } from '../entities/source-file.ts';
import type { PartRecord, PartSummary, Verification } from '../entities/records.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import type { FetchMode } from '../values/fetch-mode.ts';

/** Files he left out on purpose, so a model reading the parts knows what is missing. */
export interface ChoiceExclusion {
  readonly files: number;
  readonly bytes: number;
  readonly paths: readonly string[];
}

/** Above this many files only the count and size are written, not the list. */
export const SMALL_EXCLUSION = 40;

export interface ManifestInput {
  readonly meta: RunMeta;
  readonly records: readonly PartRecord[];
  readonly parts: readonly PartSummary[];
  readonly binary: readonly { readonly path: string; readonly bytes: number }[];
  readonly skipped: readonly { readonly path: string; readonly reason: string }[];
  readonly fileInfo: readonly FileInfo[];
  readonly verification: Verification;
  readonly verifySets: readonly { readonly label: string; readonly paths: readonly string[] }[];
  readonly tool: string;
  readonly generatedAt: string;
  readonly excludedByChoice?: ChoiceExclusion;
  readonly fetchMode?: FetchMode;
}

/** The manifest object, in the script's key order, ready for JSON.stringify. */
export function buildManifest(input: ManifestInput): unknown {
  const { meta } = input;
  return {
    repo: meta.repo,
    branch: meta.branch,
    commit: meta.commit,
    chunk: meta.chunk,
    source: meta.source,
    tool: input.tool,
    generated_at: input.generatedAt,
    // Only a text-only fetch adds this, so a full fetch stays byte-identical to the script.
    ...(input.fetchMode === 'text-only'
      ? { binary_files_downloaded: false, binary_note: 'Binary files were listed from the GitHub tree, not downloaded: their contents are not in this output.' }
      : {}),
    totals: {
      files_included: input.fileInfo.length,
      files_binary: input.binary.length,
      files_skipped: input.skipped.length,
      parts: input.parts.length,
      content_bytes: input.fileInfo.reduce((sum, info) => sum + info.bytes, 0),
      files_with_crlf_normalised: input.fileInfo.filter((info) => info.crlf).length,
    },
    ...(input.excludedByChoice ? { excluded_by_choice: choiceRecord(input.excludedByChoice) } : {}),
    parts: input.parts.map((part) => ({
      part: part.part,
      file: part.file,
      bytes: part.bytes,
      files: part.files,
      tokens: part.tokens,
    })),
    files: input.records.map((record) => ({
      path: record.path,
      split: record.split,
      offset: record.offset,
      length: record.length,
      sha256: record.sha256,
      part: record.part,
      part_file: record.part_file,
      set: record.set,
    })),
    binary_files: input.binary.map((entry) => ({ path: entry.path, bytes: entry.bytes })),
    skipped_files: input.skipped.map((entry) => ({ path: entry.path, reason: entry.reason })),
    file_info: input.fileInfo.map((info) => ({
      path: info.path,
      bytes: info.bytes,
      chars: info.chars,
      lines: info.lines,
      encoding: info.encoding,
      crlf: info.crlf,
    })),
    verification: {
      ok: input.verification.ok,
      checked_against_source: input.verification.checked_against_source,
      sets: input.verification.sets,
    },
    verify_sets: input.verifySets.map((set) => ({ label: set.label, paths: [...set.paths] })),
  };
}

function choiceRecord(excluded: ChoiceExclusion): unknown {
  return {
    files: excluded.files,
    bytes: excluded.bytes,
    ...(excluded.paths.length <= SMALL_EXCLUSION ? { paths: [...excluded.paths] } : {}),
  };
}

/** "%Y-%m-%dT%H:%M:%S%z", the script's stamp format. */
export function stamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const minutes = Math.abs(offset);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}`
  );
}
