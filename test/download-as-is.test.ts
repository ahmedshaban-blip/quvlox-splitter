import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wantsTarball, zipSelection } from '../src/data/github/selection-zip.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';
import type { RepoSnapshot } from '../src/domain/ports/repo-source.ts';

const ref = RepoRef.of('ahmedshaban-blip', 'flutter_sharez', 'instinct/feat/quvlox-identity');
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Every entry in a zip, read back without a library. */
async function readZip(bytes: Uint8Array): Promise<{ name: string; method: number; body: Uint8Array }[]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries: { name: string; method: number; body: Uint8Array }[] = [];
  let offset = 0;
  while (offset + 4 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const method = view.getUint16(offset + 8, true);
    const compressed = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const name = decoder.decode(bytes.subarray(offset + 30, offset + 30 + nameLength));
    const start = offset + 30 + nameLength + extraLength;
    const raw = bytes.subarray(start, start + compressed);
    const body = method === 8
      ? new Uint8Array(await new Response(new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
      : raw;
    entries.push({ name, method, body });
    offset = start + compressed;
  }
  return entries;
}

const readFrom = (files: Record<string, string>) => async (_owner: string, _name: string, _commit: string, path: string) => {
  const body = files[path];
  if (body === undefined) throw new Error(`raw 404 for ${path}`);
  return encoder.encode(body);
};

test('zero ticked files is refused before any request', async () => {
  let calls = 0;
  await assert.rejects(
    zipSelection(ref, 'abc123', [], 'x.zip', () => {}, undefined, { readFile: async () => { calls += 1; return new Uint8Array(); } }),
    /Nothing is ticked/,
  );
  assert.equal(calls, 0);
});

test('one file comes back with its exact bytes and its repository path', async () => {
  const result = await zipSelection(ref, 'abc123', ['lib/core/result.dart'], 'x.zip', () => {}, undefined, {
    readFile: readFrom({ 'lib/core/result.dart': 'class Result {}' }),
  });
  const entries = await readZip(new Uint8Array(await result.blob.arrayBuffer()));
  assert.deepEqual(entries.map((entry) => entry.name), ['lib/core/result.dart']);
  assert.equal(decoder.decode((entries[0] as { body: Uint8Array }).body), 'class Result {}');
  assert.equal(result.files, 1);
});

test('a folder tick expands to every path under it and keeps the full names', async () => {
  const files = { 'lib/a.dart': 'a', 'lib/deep/b.dart': 'bb', 'lib/deep/c.dart': 'ccc', 'README.md': 'readme' };
  const result = await zipSelection(ref, 'abc123', ['lib/a.dart', 'lib/deep/b.dart', 'lib/deep/c.dart'], 'x.zip', () => {}, undefined, {
    readFile: readFrom(files),
  });
  const entries = await readZip(new Uint8Array(await result.blob.arrayBuffer()));
  assert.deepEqual(entries.map((entry) => entry.name), ['lib/a.dart', 'lib/deep/b.dart', 'lib/deep/c.dart']);
  assert.equal(result.bytes, 6);
});

test('a file that fails mid-run rejects instead of hanging', async () => {
  const failing = async (_owner: string, _name: string, _commit: string, path: string) => {
    if (path === 'b.txt') throw new Error('raw 500 for b.txt');
    return encoder.encode('ok');
  };
  await assert.rejects(zipSelection(ref, 'abc123', ['a.txt', 'b.txt', 'c.txt'], 'x.zip', () => {}, undefined, { readFile: failing }), /raw 500/);
});

test('a path that does not exist surfaces the fetch error', async () => {
  await assert.rejects(
    zipSelection(ref, 'abc123', ['nope/missing.txt'], 'x.zip', () => {}, undefined, { readFile: readFrom({}) }),
    /404/,
  );
});

test('a branch with slashes is passed through untouched and the commit pins the bytes', async () => {
  const seen: string[] = [];
  await zipSelection(ref, 'deadbeefcafe', ['a.txt'], 'x.zip', () => {}, undefined, {
    readFile: async (_owner, _name, commit, path) => { seen.push(`${commit}:${path}`); return encoder.encode('x'); },
  });
  assert.deepEqual(seen, ['deadbeefcafe:a.txt']);
  assert.equal(ref.branch, 'instinct/feat/quvlox-identity');
});

test('the counter advances once per file and ends at the total', async () => {
  const steps: number[] = [];
  await zipSelection(ref, 'abc123', ['a.txt', 'b.txt', 'c.txt', 'd.txt'], 'x.zip', (progress) => steps.push(progress.done), undefined, {
    readFile: readFrom({ 'a.txt': 'a', 'b.txt': 'b', 'c.txt': 'c', 'd.txt': 'd' }),
  });
  assert.deepEqual(steps, [0, 1, 2, 3, 4]);
});

test('a large file is stored, not deflated, and keeps its bytes', async () => {
  const big = new Uint8Array(300 * 1024).map((_, index) => (index * 31) % 251);
  const result = await zipSelection(ref, 'abc123', ['big.bin'], 'x.zip', () => {}, undefined, { readFile: async () => big });
  const entries = await readZip(new Uint8Array(await result.blob.arrayBuffer()));
  assert.equal((entries[0] as { method: number }).method, 0);
  assert.deepEqual(Buffer.from((entries[0] as { body: Uint8Array }).body), Buffer.from(big));
});

test('a second download right after the first works the same way', async () => {
  const deps = { readFile: readFrom({ 'a.txt': 'first', 'b.txt': 'second' }) };
  const one = await zipSelection(ref, 'abc123', ['a.txt'], 'one.zip', () => {}, undefined, deps);
  const two = await zipSelection(ref, 'abc123', ['b.txt'], 'two.zip', () => {}, undefined, deps);
  const first = await readZip(new Uint8Array(await one.blob.arrayBuffer()));
  const second = await readZip(new Uint8Array(await two.blob.arrayBuffer()));
  assert.equal(decoder.decode((first[0] as { body: Uint8Array }).body), 'first');
  assert.equal(decoder.decode((second[0] as { body: Uint8Array }).body), 'second');
  assert.equal(one.fileName, 'one.zip');
  assert.equal(two.fileName, 'two.zip');
});

test('a selection that is most of the repository takes one tarball and says so', async () => {
  const paths = Array.from({ length: 61 }, (_, index) => `f${index}.txt`);
  const steps: { done: number; note?: string }[] = [];
  const snapshot = async (): Promise<RepoSnapshot> => { throw new Error('tarball path reached'); };
  await assert.rejects(
    zipSelection(ref, 'abc123', paths, 'x.zip', (progress) => steps.push(progress), undefined, { snapshot }, { tickedBytes: 9_000_000, repoBytes: 10_000_000 }),
    /tarball path reached/,
  );
  assert.equal(steps[0]?.note, 'downloading the repository archive');
});

test('a selection under the byte threshold never touches the tarball, however many files', async () => {
  const paths = Array.from({ length: 254 }, (_, index) => `f${index}.txt`);
  let snapshotCalls = 0;
  const result = await zipSelection(ref, 'abc123', paths, 'x.zip', () => {}, undefined, {
    readFile: async () => encoder.encode('x'),
    snapshot: async () => { snapshotCalls += 1; throw new Error('tarball path reached'); },
  }, { tickedBytes: 611_000, repoBytes: 11_000_000 });
  assert.equal(snapshotCalls, 0);
  assert.equal(result.files, 254);
});

test('the tarball route is chosen by bytes, not by file count', async () => {
  assert.equal(wantsTarball(Array.from({ length: 500 }, () => 'a'), { tickedBytes: 100_000, repoBytes: 11_000_000 }), false);
  assert.equal(wantsTarball(['a'], { tickedBytes: 9_000_000, repoBytes: 11_000_000 }), true);
  assert.equal(wantsTarball(['a'], { tickedBytes: 3_000_000, repoBytes: 11_000_000 }), false);
});
