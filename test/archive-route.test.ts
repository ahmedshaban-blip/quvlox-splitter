import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zipSelection } from '../src/data/github/selection-zip.ts';
import { commitFor } from '../src/worker/handler.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';
import type { RepoSnapshot } from '../src/domain/ports/repo-source.ts';
import { makeArchive } from './helpers/tar.ts';

const ref = RepoRef.of('ahmedshaban-blip', 'flutter_sharez', 'instinct/feat/quvlox-identity');
const commit = 'a'.repeat(40);
const big = { tickedBytes: 9_000_000, repoBytes: 10_000_000 };
const sources = { 'lib/main.dart': 'void main() {}\n', 'README.md': '# readme\n', 'assets/logo.png': 'not really a png' };

const refs = {
  head: 'b'.repeat(40),
  defaultBranch: 'main',
  refs: new Map([
    ['refs/heads/main', 'b'.repeat(40)],
    ['refs/heads/instinct/feat/quvlox-identity', 'c'.repeat(40)],
  ]),
};

test('the worker takes a pinned commit as it is, and still resolves branch names', () => {
  assert.equal(commitFor(commit, refs), commit);
  assert.equal(commitFor(commit.toUpperCase(), refs), commit);
  assert.equal(commitFor('instinct/feat/quvlox-identity', refs), 'c'.repeat(40));
  assert.equal(commitFor('no-such-branch', refs), null);
});

test('the archive route asks for the commit, not the branch, and keeps the ticked paths', async () => {
  const archive = await makeArchive('flutter_sharez-main', sources);
  const asked: string[] = [];
  const notes: string[] = [];
  const snapshot = async (target: RepoRef, options?: { onProgress?: (received: number, total: number) => void }): Promise<RepoSnapshot> => {
    asked.push(target.branch);
    options?.onProgress?.(4_000_000, 8_000_000);
    return { commit, defaultBranch: 'main', archive };
  };
  const result = await zipSelection(
    ref, commit, ['lib/main.dart', 'README.md'], 'x.zip',
    (progress) => { if (progress.note) notes.push(progress.note); },
    undefined, { snapshot }, big,
  );
  assert.deepEqual(asked, [commit], 'the archive is asked for by commit, never by branch name');
  assert.equal(notes[0], 'downloading the repository archive');
  assert.ok(notes.some((note) => note.includes('3.8 of 7.6 MB')), 'the byte count moves while it downloads');
  assert.ok(notes.some((note) => note.startsWith('expanding')), 'the unzip says what it is doing');
  assert.equal(result.files, 2);
});

test('an archive that never arrives ends in a real error instead of a wait', async () => {
  const snapshot = () => new Promise<RepoSnapshot>((_resolve, reject) => {
    setTimeout(() => reject(new DOMException('archive timeout', 'TimeoutError')), 5_000);
  });
  await assert.rejects(
    zipSelection(ref, commit, ['lib/main.dart'], 'x.zip', () => {}, undefined, { snapshot, archiveTimeoutMs: 50 }, big),
    /did not finish downloading/,
  );
});

test('a refused archive keeps its own message', async () => {
  const snapshot = async (): Promise<RepoSnapshot> => { throw new Error('Branch "x" does not exist on o/r.'); };
  await assert.rejects(
    zipSelection(ref, commit, ['lib/main.dart'], 'x.zip', () => {}, undefined, { snapshot }, big),
    /does not exist/,
  );
});
