import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareTextOnly } from '../src/domain/services/prepare-text-only.ts';
import { defaultSplitOptions } from '../src/domain/entities/split-options.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';

const ref = RepoRef.of('owner', 'repo', 'main');
const encoder = new TextEncoder();

const listing = {
  commit: 'abc123',
  defaultBranch: 'main',
  files: [
    { path: 'lib/a.dart', size: 6 },
    { path: 'lib/b.dart', size: 7 },
    { path: 'assets/logo.png', size: 2048 },
    { path: 'fonts/Inter.ttf', size: 4096 },
  ],
};

const deps = (overrides: Partial<Parameters<typeof prepareTextOnly>[2]> = {}) => ({
  list: async () => listing,
  readFile: async (_repo: RepoRef, _commit: string, path: string) => encoder.encode(path === 'lib/a.dart' ? 'aaaaaa' : 'bbbbbbb'),
  progress: { emit: () => {} },
  ...overrides,
});

test('only text files are downloaded, one request each', async () => {
  const asked: string[] = [];
  await prepareTextOnly(ref, defaultSplitOptions(), deps({
    readFile: async (_repo, _commit, path) => { asked.push(path); return encoder.encode('x'); },
  }));
  assert.deepEqual(asked.sort(), ['lib/a.dart', 'lib/b.dart']);
});

test('binary files are listed with their tree sizes and marked not downloaded', async () => {
  const prepared = await prepareTextOnly(ref, defaultSplitOptions(), deps());
  const binary = prepared.files.filter((file) => file.kind === 'binary');
  assert.deepEqual(binary.map((file) => [file.path, file.bytes]), [['assets/logo.png', 2048], ['fonts/Inter.ttf', 4096]]);
  assert.ok(binary.every((file) => (file.reason ?? '').includes('not downloaded')));
  assert.equal(prepared.fetchMode, 'text-only');
  assert.equal(prepared.textFiles, 2);
  assert.equal(prepared.binaryFiles, 2);
});

test('the commit from the listing pins every file request', async () => {
  const commits: string[] = [];
  await prepareTextOnly(ref, defaultSplitOptions(), deps({
    readFile: async (_repo, commit, path) => { commits.push(`${commit}:${path}`); return encoder.encode('x'); },
  }));
  assert.deepEqual(commits.sort(), ['abc123:lib/a.dart', 'abc123:lib/b.dart']);
});

test('progress advances per downloaded file', async () => {
  const seen: number[] = [];
  await prepareTextOnly(ref, defaultSplitOptions(), deps({
    progress: { emit: (progress) => { if (progress.stage === 'fetching' && progress.filesScanned !== undefined) seen.push(progress.filesScanned); } },
  }));
  assert.deepEqual([...seen].sort((a, b) => a - b), [1, 2]);
});

test('a listing with no text files fails instead of producing an empty run', async () => {
  await assert.rejects(
    prepareTextOnly(ref, defaultSplitOptions(), deps({ list: async () => ({ ...listing, files: [{ path: 'a.png', size: 10 }] }) })),
    /no text files matched/,
  );
});

test('exclude still applies, and the excluded file keeps its reason', async () => {
  const prepared = await prepareTextOnly(ref, { ...defaultSplitOptions(), exclude: ['lib/b.dart'] }, deps());
  const skipped = prepared.files.find((file) => file.path === 'lib/b.dart');
  assert.equal(skipped?.kind, 'skipped');
  assert.equal(prepared.textFiles, 1);
});

test('a failing file request rejects instead of hanging', async () => {
  await assert.rejects(
    prepareTextOnly(ref, defaultSplitOptions(), deps({
      readFile: async () => { throw new Error('raw 500'); },
    })),
    /raw 500/,
  );
});
