import type { RepoFile } from '../entities/repo-file.ts';
import type { SourceFile } from '../entities/source-file.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import type { TxtEntry } from '../entities/txt-file.ts';
import { sha256HexBytes } from './hashing.ts';
import { humanSize } from './human-size.ts';
import { SMALL_EXCLUSION, stamp, type ChoiceExclusion } from './manifest-json.ts';
import { extensionOf, longestBacktickRun } from './section-format.ts';

export interface MergedTextInput {
  readonly meta: RunMeta;
  readonly files: readonly RepoFile[];
  readonly entries: readonly SourceFile[];
  readonly chosen: readonly string[];
  readonly now: Date;
}

export interface MergedText {
  readonly bytes: Uint8Array;
  readonly entries: readonly TxtEntry[];
  readonly fileName: string;
  readonly excluded: ChoiceExclusion | null;
}

const encoder = new TextEncoder();

/** Bytes as characters one for one, so a fence can be counted without decoding. */
function latin1(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return text;
}

function endsWithNewline(bytes: Uint8Array): boolean {
  return bytes.length > 0 && bytes[bytes.length - 1] === 0x0a;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function fileNameFor(meta: RunMeta, files: number, now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const name = meta.repo.replace(/^https?:\/\/github\.com\//, '').replace(/[/]/g, '-');
  const when = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `${name}-${files}-files-${when}.txt`;
}

/**
 * One .txt holding every chosen file, each behind a path banner. The file bytes
 * are copied in untouched; the only text added is the banner, the fence and a
 * newline when a file does not end with one.
 */
export async function buildMergedText(input: MergedTextInput): Promise<MergedText> {
  const wanted = new Set(input.chosen);
  const byPath = new Map(input.entries.map((entry) => [entry.path, entry]));
  const chosen = input.files.filter((file) => file.kind === 'text' && wanted.has(file.path));

  const entries: TxtEntry[] = [];
  for (const file of chosen) {
    const source = byPath.get(file.path);
    if (!source) continue;
    entries.push({
      path: file.path,
      deliveredPath: file.path,
      bytes: source.bytes.length,
      sha256: await sha256HexBytes(source.bytes),
    });
  }
  const leftOut = input.files.filter((file) => file.kind === 'text' && !wanted.has(file.path));
  const excluded: ChoiceExclusion | null = leftOut.length === 0
    ? null
    : {
        files: leftOut.length,
        bytes: leftOut.reduce((sum, file) => sum + file.bytes, 0),
        paths: leftOut.map((file) => file.path),
      };

  const total = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  const header = [
    '# Quvlox Splitter bundle',
    `# repo: ${input.meta.repo}`,
    `# branch: ${input.meta.branch ?? '(default)'}`,
    `# commit: ${input.meta.commit}`,
    `# generated: ${stamp(input.now)}`,
    `# files: ${entries.length} of ${input.files.filter((file) => file.kind === 'text').length} text files`,
    `# bytes: ${total} (${humanSize(total)})`,
    ...(excluded
      ? [`# excluded by your choice: ${excluded.files} files (${humanSize(excluded.bytes)})`]
      : ['# excluded by your choice: none']),
    '# each file is copied byte for byte; a newline is added only when a file has none,',
    '# so the closing fence starts on its own line.',
    '# manifest:',
    ...entries.map((entry) => `#   ${entry.path}  ${entry.bytes} bytes  sha256:${entry.sha256}`),
    '',
  ].join('\n');

  const chunks: Uint8Array[] = [encoder.encode(header)];
  for (const entry of entries) {
    const source = byPath.get(entry.path) as SourceFile;
    const fence = '`'.repeat(Math.max(3, longestBacktickRun(latin1(source.bytes)) + 1));
    chunks.push(encoder.encode(`\n## FILE: ${entry.path}\n\n${fence}${extensionOf(entry.path)}\n`));
    chunks.push(source.bytes);
    chunks.push(encoder.encode(`${endsWithNewline(source.bytes) ? '' : '\n'}${fence}\n`));
  }

  if (excluded && excluded.paths.length <= SMALL_EXCLUSION) {
    chunks.push(encoder.encode(`\n# left out: ${excluded.paths.join(', ')}\n`));
  }

  return { bytes: concat(chunks), entries, fileName: fileNameFor(input.meta, entries.length, input.now), excluded };
}
