import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createZip } from '../src/data/zip/zip-writer.ts';
import { TarGzExtractor } from '../src/data/archive/tar-extractor.ts';
import { buildTxtFiles, deliveredPathOf } from '../src/domain/services/build-txt-files.ts';
import { prepareRepository } from '../src/domain/services/prepare-repository.ts';
import { defaultSplitOptions } from '../src/domain/entities/split-options.ts';
import { ChunkSize } from '../src/domain/values/chunk-size.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';
import type { RepoSnapshot, RepoSource } from '../src/domain/ports/repo-source.ts';
import { makeArchive } from './helpers/tar.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

class FixedSource implements RepoSource {
  private readonly archive: Uint8Array;
  constructor(archive: Uint8Array) {
    this.archive = archive;
  }
  async fetchSnapshot(): Promise<RepoSnapshot> {
    return { commit: 'b'.repeat(40), defaultBranch: 'main', archive: this.archive };
  }
}

const repo = RepoRef.of('ahmedshaban-blip', 'todo-tasks', 'main');
const options = { ...defaultSplitOptions(), chunk: ChunkSize.fromChars(2500) };
const now = new Date('2026-12-18T09:00:00Z');

const sources: Record<string, string | Uint8Array> = {
  'lib/main.dart': 'void main() {}\n',
  'lib/windows.dart': 'line one\r\nline two\r\n',
  'notes/latin.txt': new Uint8Array([0x63, 0x61, 0x66, 0xe9, 0x0a]),
  'test/main_test.dart': 'void main() {}\n',
  'assets/logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]),
};

async function setup() {
  const archive = await makeArchive('todo-tasks-main', sources);
  const prepared = await prepareRepository(
    { repo, options },
    { source: new FixedSource(archive), extractor: new TarGzExtractor() },
  );
  const meta = { repo: 'https://github.com/ahmedshaban-blip/todo-tasks', branch: 'main', commit: 'b'.repeat(40), chunk: 0, source: 'test' };
  return { prepared, meta };
}

function bytesOf(path: string): Uint8Array {
  const value = sources[path] as string | Uint8Array;
  return typeof value === 'string' ? encoder.encode(value) : value;
}

async function readZip(zip: Uint8Array): Promise<Map<string, Uint8Array>> {
  const u16 = (at: number): number => (zip[at] as number) | ((zip[at + 1] as number) << 8);
  const u32 = (at: number): number =>
    ((zip[at] as number) | ((zip[at + 1] as number) << 8) | ((zip[at + 2] as number) << 16) | ((zip[at + 3] as number) << 24)) >>> 0;
  const end = zip.length - 22;
  assert.equal(u32(end), 0x06054b50, 'end of central directory');
  const count = u16(end + 10);
  let cursor = u32(end + 16);
  const out = new Map<string, Uint8Array>();
  for (let index = 0; index < count; index += 1) {
    const method = u16(cursor + 10);
    const compressed = u32(cursor + 20);
    const nameLength = u16(cursor + 28);
    const localOffset = u32(cursor + 42);
    const name = decoder.decode(zip.subarray(cursor + 46, cursor + 46 + nameLength));
    const start = localOffset + 30 + u16(localOffset + 26);
    const body = zip.subarray(start, start + compressed);
    if (method === 8) {
      const stream = new Blob([body as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out.set(name, new Uint8Array(await new Response(stream).arrayBuffer()));
    } else {
      out.set(name, body);
    }
    cursor += 46 + nameLength;
  }
  return out;
}

test('every txt is the original file byte for byte, CRLF and latin-1 included', async () => {
  const { prepared, meta } = await setup();
  const chosen = prepared.files.filter((file) => file.kind === 'text').map((file) => file.path);
  const txt = await buildTxtFiles({ meta, files: prepared.files, entries: prepared.entries, chosen, naming: 'convert', now });

  assert.equal(txt.verified, true);
  assert.equal(txt.entries.length, 4);
  for (const path of ['lib/main.dart', 'lib/windows.dart', 'notes/latin.txt', 'test/main_test.dart']) {
    const copy = txt.contents.get(deliveredPathOf(path, 'convert')) as Uint8Array;
    assert.deepEqual([...copy], [...bytesOf(path)], `${path} changed`);
  }
});

test('the zip keeps the folders and adds .txt to every name', async () => {
  const { prepared, meta } = await setup();
  const chosen = prepared.files.filter((file) => file.kind === 'text').map((file) => file.path);
  const txt = await buildTxtFiles({ meta, files: prepared.files, entries: prepared.entries, chosen, naming: 'convert', now });
  const zip = await createZip([
    ...[...txt.contents].map(([name, bytes]) => ({ name, bytes })),
    { name: 'manifest.json', text: txt.manifestJson },
  ]);
  const entries = await readZip(zip);
  assert.deepEqual([...entries.keys()], [
    'lib/main.dart.txt',
    'lib/windows.dart.txt',
    'notes/latin.txt.txt',
    'test/main_test.dart.txt',
    'manifest.json',
  ]);
  assert.deepEqual([...(entries.get('notes/latin.txt.txt') as Uint8Array)], [...bytesOf('notes/latin.txt')]);
  assert.deepEqual([...(entries.get('lib/windows.dart.txt') as Uint8Array)], [...bytesOf('lib/windows.dart')]);
});

test('a filtered run delivers exactly the ticked files and records the rest', async () => {
  const { prepared, meta } = await setup();
  const chosen = ['lib/main.dart', 'notes/latin.txt'];
  const txt = await buildTxtFiles({ meta, files: prepared.files, entries: prepared.entries, chosen, naming: 'convert', now });

  assert.deepEqual(txt.entries.map((entry) => entry.path), chosen);
  assert.deepEqual(txt.entries.map((entry) => entry.deliveredPath), ['lib/main.dart.txt', 'notes/latin.txt.txt']);
  assert.equal(txt.excluded?.files, 2);
  assert.deepEqual(txt.excluded?.paths, ['lib/windows.dart', 'test/main_test.dart']);

  const manifest = JSON.parse(txt.manifestJson);
  assert.equal(manifest.mode, 'one-file-each');
  assert.equal(manifest.naming, 'convert-to-txt');
  assert.equal(manifest.excluded_by_choice.files, 2);
  assert.equal(manifest.totals.files, 2);
  assert.deepEqual(manifest.files[0], {
    path: 'lib/main.dart',
    delivered_path: 'lib/main.dart.txt',
    bytes: bytesOf('lib/main.dart').length,
    sha256: txt.entries[0]?.sha256,
  });
  assert.ok(txt.manifestMarkdown.includes('## Excluded by your choice'));
});

test('a binary file cannot be turned into a txt, even if it is asked for', async () => {
  const { prepared, meta } = await setup();
  const txt = await buildTxtFiles({
    meta,
    files: prepared.files,
    entries: prepared.entries,
    chosen: ['assets/logo.png', 'lib/main.dart'],
    naming: 'convert',
    now,
  });
  assert.deepEqual(txt.entries.map((entry) => entry.path), ['lib/main.dart']);
  assert.equal(txt.binaryFiles.length, 1);
});

test('a full txt run records no exclusions, so the manifest stays quiet', async () => {
  const { prepared, meta } = await setup();
  const chosen = prepared.files.filter((file) => file.kind === 'text').map((file) => file.path);
  const txt = await buildTxtFiles({ meta, files: prepared.files, entries: prepared.entries, chosen, naming: 'convert', now });
  const manifest = JSON.parse(txt.manifestJson);
  assert.equal('excluded_by_choice' in manifest, false);
  assert.equal(txt.manifestMarkdown.includes('## Excluded by your choice'), false);
});

test('keeping the original extension changes the names and nothing else', async () => {
  const { prepared, meta } = await setup();
  const chosen = prepared.files.filter((file) => file.kind === 'text').map((file) => file.path);

  const converted = await buildTxtFiles({ meta, files: prepared.files, entries: prepared.entries, chosen, naming: 'convert', now });
  const kept = await buildTxtFiles({ meta, files: prepared.files, entries: prepared.entries, chosen, naming: 'keep', now });

  assert.deepEqual(kept.entries.map((entry) => entry.deliveredPath), chosen);
  assert.equal(kept.naming, 'keep');
  const manifest = JSON.parse(kept.manifestJson);
  assert.equal(manifest.naming, 'keep-original-extension');
  assert.deepEqual(manifest.files.map((entry: { delivered_path: string }) => entry.delivered_path), chosen);

  // Same bytes, same hashes, same count: only the delivered names differ.
  assert.deepEqual(kept.entries.map((entry) => entry.sha256), converted.entries.map((entry) => entry.sha256));
  assert.equal(kept.bytes, converted.bytes);
  for (const entry of kept.entries) {
    assert.deepEqual([...(kept.contents.get(entry.deliveredPath) as Uint8Array)], [...bytesOf(entry.path)]);
  }

  const zip = await createZip([...kept.contents].map(([name, bytes]) => ({ name, bytes })));
  const names = [...(await readZip(zip)).keys()];
  assert.deepEqual(names, [...chosen], 'folders and extensions stay exactly as they are');
});
