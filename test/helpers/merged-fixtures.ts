import { TarGzExtractor } from '../../src/data/archive/tar-extractor.ts';
import { defaultSplitOptions } from '../../src/domain/entities/split-options.ts';
import { prepareRepository } from '../../src/domain/services/prepare-repository.ts';
import { ChunkSize } from '../../src/domain/values/chunk-size.ts';
import { RepoRef } from '../../src/domain/values/repo-ref.ts';
import type { RepoSnapshot, RepoSource } from '../../src/domain/ports/repo-source.ts';
import { makeArchive } from './tar.ts';

const encoder = new TextEncoder();
export const decoder = new TextDecoder();

class FixedSource implements RepoSource {
  private readonly archive: Uint8Array;
  constructor(archive: Uint8Array) {
    this.archive = archive;
  }
  async fetchSnapshot(): Promise<RepoSnapshot> {
    return { commit: 'd'.repeat(40), defaultBranch: 'main', archive: this.archive };
  }
}

const repo = RepoRef.of('ahmedshaban-blip', 'todo-tasks', 'main');
const options = { ...defaultSplitOptions(), chunk: ChunkSize.fromChars(2500) };
export const meta = {
  repo: 'https://github.com/ahmedshaban-blip/todo-tasks',
  branch: 'main',
  commit: 'd'.repeat(40),
  chunk: 0,
  source: 'test',
};
export const now = new Date('2026-12-18T09:52:00Z');

const sources: Record<string, string | Uint8Array> = {
  'lib/main.dart': 'void main() {}\n',
  'lib/windows.dart': 'line one\r\nline two\r\n',
  'notes/latin.txt': new Uint8Array([0x63, 0x61, 0x66, 0xe9, 0x0a]),
  'notes/no-newline.txt': 'no trailing newline',
  'test/main_test.dart': 'void main() {}\n',
  'assets/logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]),
};

/** Any repository, prepared: the shared fixture, or one built for a single test. */
export async function prepare(files: Record<string, string | Uint8Array> = sources) {
  const archive = await makeArchive('todo-tasks-main', files);
  return prepareRepository({ repo, options }, { source: new FixedSource(archive), extractor: new TarGzExtractor() });
}

export async function setup() {
  return prepare();
}

/** The bytes the fixture put in the archive, so a bundle can be searched for them. */
export function bytesOf(path: string): Uint8Array {
  const value = sources[path] as string | Uint8Array;
  return typeof value === 'string' ? encoder.encode(value) : value;
}

/** True when the needle appears in the haystack byte for byte. */
export function contains(haystack: Uint8Array, needle: Uint8Array): boolean {
  outer: for (let index = 0; index + needle.length <= haystack.length; index += 1) {
    for (let offset = 0; offset < needle.length; offset += 1) {
      if (haystack[index + offset] !== needle[offset]) continue outer;
    }
    return true;
  }
  return false;
}
