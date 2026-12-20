import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildManifest } from '../src/domain/services/manifest-json.ts';
import { buildSummary } from '../src/domain/services/run-text-files.ts';
import { binariesDownloaded, isFetchMode } from '../src/domain/values/fetch-mode.ts';

const base = {
  meta: { repo: 'https://github.com/o/r', branch: 'main', commit: 'abc', chunk: 150000, source: 'codeload.github.com/o/r@abc' },
  records: [],
  parts: [],
  binary: [{ path: 'a.png', bytes: 2048 }],
  skipped: [],
  fileInfo: [],
  verification: { ok: true, checked_against_source: true, sets: [] },
  verifySets: [],
  tool: 'quvlox-splitter 2.0',
  generatedAt: '2026-01-01T00:00:00Z',
} as const;

test('a full fetch adds nothing to the manifest, so it stays script-compatible', () => {
  const manifest = buildManifest({ ...base, fetchMode: 'full' }) as Record<string, unknown>;
  assert.equal('binary_files_downloaded' in manifest, false);
  assert.equal('binary_note' in manifest, false);
  assert.equal(JSON.stringify(buildManifest({ ...base } as never)), JSON.stringify(manifest));
});

test('a text-only fetch says in the manifest that binaries were not downloaded', () => {
  const manifest = buildManifest({ ...base, fetchMode: 'text-only' }) as Record<string, unknown>;
  assert.equal(manifest['binary_files_downloaded'], false);
  assert.match(String(manifest['binary_note']), /not downloaded/);
  assert.deepEqual(manifest['binary_files'], [{ path: 'a.png', bytes: 2048 }]);
});

test('the text summary names the text-only fetch', () => {
  const summary = buildSummary({
    meta: base.meta,
    included: ['b.txt'],
    chars: 10,
    binaryCount: 1,
    skippedCount: 0,
    parts: [],
    libParts: [],
    verification: base.verification,
    crlfFiles: 0,
    splitFiles: 0,
    fetchMode: 'text-only',
  });
  assert.match(summary, /text files only/);
  const full = buildSummary({
    meta: base.meta, included: ['b.txt'], chars: 10, binaryCount: 1, skippedCount: 0,
    parts: [], libParts: [], verification: base.verification, crlfFiles: 0, splitFiles: 0, fetchMode: 'full',
  });
  assert.doesNotMatch(full, /text files only/);
});

test('only the two known modes are accepted, and full is the default', () => {
  assert.equal(isFetchMode('full'), true);
  assert.equal(isFetchMode('text-only'), true);
  assert.equal(isFetchMode('fast'), false);
  assert.equal(binariesDownloaded('full'), true);
  assert.equal(binariesDownloaded('text-only'), false);
});
