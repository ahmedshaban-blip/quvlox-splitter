import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzip } from '../src/data/archive/gunzip.ts';
import { readTar } from '../src/data/archive/tar-reader.ts';
import { TarGzExtractor } from '../src/data/archive/tar-extractor.ts';
import { makeArchive } from './helpers/tar.ts';

test('reads files out of a tar', async () => {
  const archive = await makeArchive('repo-main', { 'a.txt': 'alpha\n', 'dir/b.txt': 'beta\n' });
  const entries = readTar(await gunzip(archive));
  assert.deepEqual(entries.map((entry) => entry.path), ['repo-main/a.txt', 'repo-main/dir/b.txt']);
  assert.equal(new TextDecoder().decode(entries[0]?.bytes), 'alpha\n');
});

test('the extractor strips the github root folder', async () => {
  const archive = await makeArchive('todo-tasks-main', { 'lib/main.dart': 'void main() {}\n' });
  const files = await new TarGzExtractor().extract(archive);
  assert.deepEqual(files.map((file) => file.path), ['lib/main.dart']);
});

test('binary bytes survive extraction untouched', async () => {
  const bytes = new Uint8Array([0, 1, 2, 250, 251]);
  const archive = await makeArchive('r-main', { 'blob.bin': bytes });
  const files = await new TarGzExtractor().extract(archive);
  assert.deepEqual([...(files[0]?.bytes ?? [])], [...bytes]);
});
