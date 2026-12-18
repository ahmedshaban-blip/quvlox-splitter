import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RepoFile } from '../src/domain/entities/repo-file.ts';
import { allDirectories, buildTree, flattenTree, pathsUnder } from '../src/domain/services/file-tree.ts';

const file = (path: string, bytes = 10): RepoFile => ({ path, bytes, kind: 'text', reason: null });

const files = [
  file('lib/main.dart', 100),
  file('lib/features/tasks/task.dart', 200),
  file('lib/features/settings/settings.dart', 300),
  file('README.md', 50),
  { path: 'assets/logo.png', bytes: 900, kind: 'binary' as const, reason: 'binary' },
];

test('folders come before files and totals roll up', () => {
  const tree = buildTree(files);
  assert.deepEqual(tree.map((node) => node.name), ['assets', 'lib', 'README.md']);

  const lib = tree[1];
  assert.equal(lib.dir, true);
  assert.equal(lib.files, 3);
  assert.equal(lib.selectable, 3);
  assert.equal(lib.bytes, 600);
  assert.deepEqual(lib.children.map((node) => node.name), ['features', 'main.dart']);

  const assets = tree[0];
  assert.equal(assets.selectable, 0, 'a binary file can never be picked');
  assert.equal(assets.files, 1);
});

test('a folder path holds every file under it', () => {
  const tree = buildTree(files);
  const lib = tree[1];
  assert.deepEqual(pathsUnder(lib).sort(), [
    'lib/features/settings/settings.dart',
    'lib/features/tasks/task.dart',
    'lib/main.dart',
  ]);
  assert.deepEqual(pathsUnder(tree[2]), ['README.md']);
  assert.deepEqual(pathsUnder(tree[0]), []);
});

test('rows only appear under an open folder', () => {
  const tree = buildTree(files);
  const closed = flattenTree(tree, new Set());
  assert.deepEqual(closed.map((row) => row.node.name), ['assets', 'lib', 'README.md']);

  const open = flattenTree(tree, new Set(['lib']));
  assert.deepEqual(open.map((row) => row.node.name), ['assets', 'lib', 'features', 'main.dart', 'README.md']);
  assert.deepEqual(open.map((row) => row.depth), [0, 0, 1, 1, 0]);

  assert.deepEqual(allDirectories(tree).sort(), ['assets', 'lib', 'lib/features', 'lib/features/settings', 'lib/features/tasks']);
});
