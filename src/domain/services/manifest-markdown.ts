import type { FileInfo } from '../entities/source-file.ts';
import type { PartRecord, PartSummary, Verification } from '../entities/records.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import { humanSize } from './human-size.ts';
import { SMALL_EXCLUSION, type ChoiceExclusion } from './manifest-json.ts';
import type { FetchMode } from '../values/fetch-mode.ts';

export interface MarkdownInput {
  readonly meta: RunMeta;
  readonly records: readonly PartRecord[];
  readonly parts: readonly PartSummary[];
  readonly binary: readonly { readonly path: string; readonly bytes: number }[];
  readonly skipped: readonly { readonly path: string; readonly reason: string }[];
  readonly fileInfo: readonly FileInfo[];
  readonly verification: Verification;
  readonly excludedByChoice?: ChoiceExclusion;
  readonly fetchMode?: FetchMode;
}

function partLabel(set: string): string {
  if (!set) return 'full';
  return set.startsWith('lib') ? 'lib' : 'full';
}

function whereFor(recs: readonly PartRecord[]): string {
  return recs
    .map((rec) => `${partLabel(rec.set)} ${rec.part}${rec.split ? ` (${rec.split})` : ''}`)
    .join(', ');
}

export function buildManifestMarkdown(input: MarkdownInput): string {
  const { meta } = input;
  const infoByPath = new Map(input.fileInfo.map((info) => [info.path, info]));
  const byKey = new Map<string, PartRecord[]>();
  for (const rec of input.records) {
    const key = `${rec.set}\u0000${rec.path}`;
    const list = byKey.get(key) ?? [];
    list.push(rec);
    byKey.set(key, list);
  }

  const lines = [
    `# Manifest: ${meta.repo}`,
    '',
    `- branch: ${meta.branch ?? '(default)'}`,
    `- commit: ${meta.commit}`,
    `- chunk limit: ${meta.chunk} characters`,
    `- files included: ${input.fileInfo.length}`,
    `- parts: ${input.parts.length}`,
    `- verification: ${input.verification.ok ? 'PASS' : 'FAIL'}`,
    '',
    '| file | set | bytes | lines | parts | sha256 |',
    '| --- | --- | --- | --- | --- | --- |',
  ];

  for (const key of [...byKey.keys()].sort()) {
    const recs = (byKey.get(key) ?? []).sort((a, b) => a.part - b.part || a.offset - b.offset);
    const [set, path] = key.split('\u0000') as [string, string];
    const info = infoByPath.get(path);
    lines.push(
      `| ${path} | ${partLabel(set)} | ${info?.bytes ?? ''} | ${info?.lines ?? ''} | ${whereFor(recs)} | ${(recs[0] as PartRecord).sha256.slice(0, 12)} |`,
    );
  }

  const splitKeys = [...new Set(input.records.filter((rec) => rec.split).map((rec) => `${rec.set}\u0000${rec.path}`))].sort();
  if (splitKeys.length > 0) {
    lines.push('', '## WARNING: files split across parts', '',
      'These files were bigger than the chunk limit. Their pieces are in the order',
      'given below; join them back in that order to recover the file.', '');
    for (const key of splitKeys) {
      const recs = (byKey.get(key) ?? []).sort((a, b) => a.part - b.part || a.offset - b.offset);
      const where = recs.map((rec) => `part ${rec.part} (${rec.split})`).join(', ');
      lines.push(`- ${(key.split('\u0000') as string[])[1]} [${partLabel((key.split('\u0000') as string[])[0] as string)}]: ${where}`);
    }
  }
  if (input.excludedByChoice) {
    const { files, bytes, paths } = input.excludedByChoice;
    lines.push(
      '',
      '## Excluded by your choice',
      '',
      `${files} files (${humanSize(bytes)}) were left out before splitting, so this project is`,
      'bigger than the files in these parts.',
    );
    if (paths.length <= SMALL_EXCLUSION) {
      for (const path of paths) lines.push(`- ${path}`);
    } else {
      lines.push('', `The list is long, so only the count and size are recorded here.`);
    }
  }
  if (input.fetchMode === 'text-only' && input.binary.length > 0) {
    lines.push('', '> Binary files were not downloaded in this run. Their sizes come from the GitHub tree listing, and their contents are not in this output.', '');
  }
  if (input.binary.length > 0) {
    lines.push('', '## Skipped as binary', '');
    for (const entry of input.binary) lines.push(`- ${entry.path} (${humanSize(entry.bytes)})`);
  }
  if (input.skipped.length > 0) {
    lines.push('', '## Skipped by filters', '');
    for (const entry of input.skipped) lines.push(`- ${entry.path}: ${entry.reason}`);
  }
  return `${lines.join('\n')}\n`;
}
