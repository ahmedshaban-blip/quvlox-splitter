import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectFiles } from '../src/domain/services/file-selector.ts';
import { defaultSplitOptions } from '../src/domain/entities/split-options.ts';
import { ChunkSize } from '../src/domain/values/chunk-size.ts';
import type { SourceFile } from '../src/domain/entities/source-file.ts';

const encoder = new TextEncoder();
const file = (path: string, text: string | Uint8Array): SourceFile => ({
  path,
  bytes: typeof text === 'string' ? encoder.encode(text) : text,
});

const entries = [
  file('README.md', '# hi\n'),
  file('lib/main.dart', 'void main() {}\n'),
  file('lib/.dart_tool/x.json', '{}\n'),
  file('build/out.txt', 'built\n'),
  file('assets/logo.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47])),
  file('notes.bin', new Uint8Array([0x00, 0x01, 0x02])),
  file('docs/guide.txt', 'guide\n'),
];

const options = { ...defaultSplitOptions(), chunk: ChunkSize.fromChars(2000) };

test('keeps text files and drops skipped directories and binaries', () => {
  const selection = selectFiles(entries, options);
  assert.deepEqual(selection.included, ['README.md', 'docs/guide.txt', 'lib/main.dart']);
  assert.deepEqual(selection.binary.map((entry) => entry.path), ['assets/logo.png', 'notes.bin']);
  assert.ok(selection.skipped.some((entry) => entry.path === 'build/out.txt' && entry.reason === 'inside a skipped directory'));
});

test('include and exclude win in the same order as the script', () => {
  const selection = selectFiles(entries, { ...options, include: ['lib/*'], exclude: ['*.md'] });
  assert.deepEqual(selection.included, ['lib/main.dart']);
  assert.ok(selection.skipped.some((entry) => entry.path === 'README.md' && entry.reason === 'not matched by --include'));
});

test('max file bytes and extension filters report the script reasons', () => {
  const selection = selectFiles(entries, { ...options, maxFileBytes: 5, extensions: ['md', 'txt'] });
  assert.deepEqual(selection.included, ['README.md']);
  assert.ok(selection.skipped.some((entry) => entry.reason === 'extension filter'));
  assert.ok(selection.skipped.some((entry) => entry.reason.startsWith('larger than --max-file-bytes')));
});
