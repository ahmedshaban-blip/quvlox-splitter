import type { PartSummary, Verification } from '../entities/records.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import { humanSize } from './human-size.ts';
import type { ChoiceExclusion } from './manifest-json.ts';
import type { FetchMode } from '../values/fetch-mode.ts';

export interface SummaryInput {
  readonly meta: RunMeta;
  readonly included: readonly string[];
  readonly chars: number;
  readonly binaryCount: number;
  readonly skippedCount: number;
  readonly parts: readonly PartSummary[];
  readonly libParts: readonly PartSummary[];
  readonly verification: Verification;
  readonly crlfFiles: number;
  readonly splitFiles: number;
  readonly excludedByChoice?: ChoiceExclusion;
  readonly fetchMode?: FetchMode;
}

export function buildBinaryList(binary: readonly { readonly path: string; readonly bytes: number }[]): string {
  if (binary.length === 0) return 'No binary files were found.\n';
  const lines = [`${binary.length} binary files skipped (not included in any part):`, ''];
  for (const entry of binary) {
    lines.push(`${entry.path}  (${entry.bytes} bytes, ${humanSize(entry.bytes)})`);
  }
  return `${lines.join('\n')}\n`;
}

export function buildSummary(input: SummaryInput): string {
  const { meta } = input;
  const lines = [
    'repo_splitter.py compatible run (quvlox splitter)',
    `repo: ${meta.repo}`,
    `branch: ${meta.branch ?? '(default)'}`,
    `commit: ${meta.commit}`,
    `chunk limit: ${meta.chunk} characters`,
    `files included: ${input.included.length} (${humanSize(input.chars)} of text)`,
    `binary files skipped: ${input.binaryCount}`,
    `filtered out: ${input.skippedCount}`,
    `parts: ${input.parts.length}`,
    `lib-only parts: ${input.libParts.length}`,
    `verification: ${input.verification.ok ? 'PASS' : 'FAIL'}`,
  ];
  if (input.excludedByChoice) {
    lines.push(
      `excluded by choice: ${input.excludedByChoice.files} files (${humanSize(input.excludedByChoice.bytes)})`,
    );
  }
  if (input.fetchMode === 'text-only') {
    lines.push('fetch: text files only - binary files were not downloaded, their sizes come from the GitHub tree');
  }
  if (input.crlfFiles > 0) lines.push(`files with CRLF line endings normalised to LF: ${input.crlfFiles}`);
  if (input.splitFiles > 0) lines.push(`files split across parts: ${input.splitFiles} (see manifest.md)`);
  for (const stats of input.verification.sets) {
    lines.push(
      `  ${stats.label}: ${stats.files_in_parts}/${stats.expected_files} files, ` +
        `${stats.sections} sections, ${stats.problems.length} problems`,
    );
  }
  return `${lines.join('\n')}\n`;
}
