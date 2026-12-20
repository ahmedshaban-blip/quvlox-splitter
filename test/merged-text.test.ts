import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMergedText } from '../src/domain/services/build-merged-text.ts';
import { stamp } from '../src/domain/services/manifest-json.ts';
import { bytesOf, contains, decoder, meta, now, prepare, setup } from './helpers/merged-fixtures.ts';

test('every file in the merged txt keeps its own bytes', async () => {
  const prepared = await setup();
  const chosen = ['lib/main.dart', 'lib/windows.dart', 'notes/latin.txt', 'notes/no-newline.txt'];
  const merged = await buildMergedText({ meta, files: prepared.files, entries: prepared.entries, chosen, now });

  for (const path of chosen) {
    assert.ok(contains(merged.bytes, bytesOf(path)), `${path} is not in the bundle verbatim`);
    assert.ok(decoder.decode(merged.bytes).includes(`## FILE: ${path}`), `${path} has no banner`);
  }
  assert.equal(merged.entries.length, 4);
  assert.ok(merged.fileName.startsWith('ahmedshaban-blip-todo-tasks-4-files-'));
  assert.ok(merged.fileName.endsWith('.txt'));
});

test('the header is a manifest of this download alone', async () => {
  const prepared = await setup();
  const merged = await buildMergedText({
    meta,
    files: prepared.files,
    entries: prepared.entries,
    chosen: ['lib/main.dart'],
    now,
  });
  const text = decoder.decode(merged.bytes);
  assert.ok(text.includes('# files: 1 of 5 text files'));
  assert.ok(text.includes(`# generated: ${stamp(now)}`), 'the moment it was made is in the header');
  assert.ok(text.includes('#   lib/main.dart  '));
  assert.ok(text.includes(`sha256:${merged.entries[0]?.sha256}`));
  assert.ok(text.includes('# excluded by your choice: 4 files'));
  assert.equal(text.includes('## FILE: lib/windows.dart'), false);
});

test('two downloads from one run each hold only what was ticked', async () => {
  const prepared = await setup();
  const first = await buildMergedText({
    meta,
    files: prepared.files,
    entries: prepared.entries,
    chosen: ['lib/main.dart', 'lib/windows.dart'],
    now,
  });
  const second = await buildMergedText({
    meta,
    files: prepared.files,
    entries: prepared.entries,
    chosen: ['notes/latin.txt'],
    now: new Date('2026-12-18T09:53:00Z'),
  });

  const firstText = decoder.decode(first.bytes);
  const secondText = decoder.decode(second.bytes);
  assert.ok(firstText.includes('## FILE: lib/main.dart'));
  assert.ok(firstText.includes('## FILE: lib/windows.dart'));
  assert.equal(firstText.includes('## FILE: notes/latin.txt'), false);
  assert.ok(secondText.includes('## FILE: notes/latin.txt'));
  assert.equal(secondText.includes('## FILE: lib/main.dart'), false);
  assert.notEqual(first.fileName, second.fileName, 'the name carries the moment it was made');
  assert.ok(second.fileName.includes('-1-files-'));
});

test('a file whose content holds a fence still gets a longer fence', async () => {
  const prepared = await prepare({ 'docs/sample.md': 'text\n```\ninner\n```\n' });
  const merged = await buildMergedText({
    meta,
    files: prepared.files,
    entries: prepared.entries,
    chosen: ['docs/sample.md'],
    now,
  });
  const text = decoder.decode(merged.bytes);
  assert.ok(text.includes('````md'), 'the opening fence outgrows the backticks inside');
  assert.ok(text.includes('````\n'), 'and closes with the same length');
});

test('a binary file is never bundled', async () => {
  const prepared = await setup();
  const merged = await buildMergedText({
    meta,
    files: prepared.files,
    entries: prepared.entries,
    chosen: ['assets/logo.png'],
    now,
  });
  assert.equal(merged.entries.length, 0);
  assert.equal(decoder.decode(merged.bytes).includes('## FILE: assets/logo.png'), false);
});
