import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filesUnder, folderFrom, parseFolderUrl, pointsAtFile, resolveTarget } from '../src/domain/services/folder-url.ts';

const refs = new Set(['main', 'feat/mirroring-studio-modes', 'instinct/feature/phase-1-engine']);
const isRef = (candidate: string): boolean => refs.has(candidate);

test('a whole repo link resolves to the default branch and no folder', () => {
  const target = parseFolderUrl('https://github.com/ahmedshaban-blip/todo-tasks');
  assert.deepEqual(target.branchCandidates, []);
  assert.deepEqual(resolveTarget(target, isRef, 'main'), { branch: 'main', folder: null });
});

test('a folder link on a simple branch gives the folder', () => {
  const target = parseFolderUrl('https://github.com/a/b/tree/main/lib/core');
  assert.deepEqual(resolveTarget(target, isRef, 'main'), { branch: 'main', folder: 'lib/core' });
});

test('a branch with slashes is probed longest-first and the folder survives', () => {
  const target = parseFolderUrl('https://github.com/a/b/tree/feat/mirroring-studio-modes/lib');
  assert.deepEqual(resolveTarget(target, isRef, 'main'), { branch: 'feat/mirroring-studio-modes', folder: 'lib' });
});

test('a branch that does not exist resolves to nothing', () => {
  const target = parseFolderUrl('https://github.com/a/b/tree/nope/not-real');
  assert.equal(resolveTarget(target, isRef, 'main'), null);
});

test('a link to a file is recognised as a file, not a folder', () => {
  const target = parseFolderUrl('https://github.com/a/b/tree/main/lib/main.dart');
  const resolved = resolveTarget(target, isRef, 'main');
  assert.deepEqual(resolved, { branch: 'main', folder: 'lib/main.dart' });
  assert.equal(pointsAtFile(resolved?.folder ?? null, ['lib/main.dart', 'lib/other.dart']), true);
  assert.equal(pointsAtFile('lib', ['lib/main.dart']), false);
});

test('files under a folder, and every file for a whole repo', () => {
  const paths = ['lib/main.dart', 'lib/core/a.dart', 'lib2/b.dart', 'README.md'];
  assert.deepEqual(filesUnder(paths, 'lib'), ['lib/main.dart', 'lib/core/a.dart']);
  assert.deepEqual(filesUnder(paths, null), paths);
});

test('folderFrom strips the branch and leaves the rest', () => {
  const target = parseFolderUrl('https://github.com/a/b/tree/instinct/feature/phase-1-engine/docs');
  assert.equal(folderFrom(target, 'instinct/feature/phase-1-engine'), 'docs');
  assert.equal(folderFrom(parseFolderUrl('https://github.com/a/b/tree/main'), 'main'), null);
});
