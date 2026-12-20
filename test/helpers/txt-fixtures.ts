import assert from 'node:assert/strict';
import { TarGzExtractor } from '../../src/data/archive/tar-extractor.ts';
import { defaultSplitOptions } from '../../src/domain/entities/split-options.ts';
import { prepareRepository } from '../../src/domain/services/prepare-repository.ts';
import { ChunkSize } from '../../src/domain/values/chunk-size.ts';
import { RepoRef } from '../../src/domain/values/repo-ref.ts';
import type { RepoSnapshot, RepoSource } from '../../src/domain/ports/repo-source.ts';
import { makeArchive } from './tar.ts';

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
export const now = new Date('2026-12-18T09:00:00Z');
export const meta = {
  repo: 'https://github.com/ahmedshaban-blip/todo-tasks',
  branch: 'main',
  commit: 'b'.repeat(40),
  chunk: 0,
  source: 'test',
};

const sources: Record<string, string | Uint8Array> = {
  'lib/main.dart': 'void main() {}\n',
  'lib/windows.dart': 'line one\r\nline two\r\n',
  'notes/latin.txt': new Uint8Array([0x63, 0x61, 0x66, 0xe9, 0x0a]),
  'test/main_test.dart': 'void main() {}\n',
  'assets/logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]),
};

/** One repository, prepared once: the fixture every txt test starts from. */
export async function setup() {
  const archive = await makeArchive('todo-tasks-main', sources);
  const prepared = await prepareRepository(
    { repo, options },
    { source: new FixedSource(archive), extractor: new TarGzExtractor() },
  );
  return { prepared, meta };
}

/** The bytes the fixture put in the archive, so a copy can be compared with it. */
export function bytesOf(path: string): Uint8Array {
  const value = sources[path] as string | Uint8Array;
  return typeof value === 'string' ? encoder.encode(value) : value;
}

/** Reads a zip back without a library, so the test checks the real archive. */
export async function readZip(zip: Uint8Array): Promise<Map<string, Uint8Array>> {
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
