import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RepoFile } from '../src/domain/entities/repo-file.ts';
import { buildTree, pathsUnder } from '../src/domain/services/file-tree.ts';
import { EMPTY_SELECTION, everything, isSelected, textPaths, withFilter, withPaths } from '../src/domain/services/selection-set.ts';
import { buildSelectionView } from '../src/domain/services/selection-view.ts';
import { FILTERS, looksLikeAsset, looksLikeTest } from '../src/domain/services/selection-filters.ts';

const file = (path: string): RepoFile => ({ path, bytes: path.length, kind: 'text', reason: null });

const files: RepoFile[] = [
  file('lib/main.dart'),
  file('lib/features/tasks/task.dart'),
  file('lib/features/tasks/task_cubit.dart'),
  file('test/task_test.dart'),
  file('test/widget_test.dart'),
  file('assets/logo.svg'),
  file('pubspec.yaml'),
  file('README.md'),
  { path: 'assets/photo.png', bytes: 10, kind: 'binary', reason: 'binary' },
];

test('everything is selected by default, binaries never are', () => {
  const view = buildSelectionView(files, buildTree(files), EMPTY_SELECTION);
  assert.equal(view.filesTotal, 8);
  assert.equal(view.filesSelected, 8);
  assert.equal(isSelected(files[8] as RepoFile, EMPTY_SELECTION), false);
});

test('the three filters keep what their names promise', () => {
  const codeOnly = FILTERS[0] as (typeof FILTERS)[number];
  const noTests = FILTERS[1] as (typeof FILTERS)[number];
  const noAssets = FILTERS[2] as (typeof FILTERS)[number];

  assert.equal(codeOnly.keeps(file('lib/main.dart')), true);
  assert.equal(codeOnly.keeps(file('pubspec.yaml')), false);
  assert.equal(codeOnly.keeps(file('README.md')), false);

  assert.equal(noTests.keeps(file('test/widget_test.dart')), false);
  assert.equal(noTests.keeps(file('lib/features/tasks/task.dart')), true);
  assert.equal(looksLikeTest('lib/foo.test.ts'), true);
  assert.equal(looksLikeTest('lib/latest.dart'), false);

  assert.equal(noAssets.keeps(file('assets/logo.svg')), false);
  assert.equal(noAssets.keeps(file('lib/images/icon.dart')), false);
  assert.equal(noAssets.keeps(file('lib/main.dart')), true);
  assert.equal(looksLikeAsset('web/public/app.js'), false, 'a file inside public is not itself an asset extension');
});

test('filters change the count, and a hand tick beats a filter', () => {
  const filtered = withFilter(EMPTY_SELECTION, 'no-tests');
  const view = buildSelectionView(files, buildTree(files), filtered);
  assert.equal(view.filesSelected, 6);

  const keepOne = withPaths(filtered, ['test/widget_test.dart'], true);
  assert.equal(buildSelectionView(files, buildTree(files), keepOne).filesSelected, 7);
  assert.equal(isSelected(file('test/widget_test.dart'), keepOne), true);

  const dropOne = withPaths(filtered, ['lib/main.dart'], false);
  assert.equal(isSelected(file('lib/main.dart'), dropOne), false);
});

test('a filter after None brings its own files back', () => {
  const none = withPaths(everything(), textPaths(files), false);
  assert.equal(buildSelectionView(files, buildTree(files), none).filesSelected, 0);
  const tests = withFilter(none, 'no-tests');
  assert.equal(buildSelectionView(files, buildTree(files), tests).filesSelected, 6);
});

test('a folder box is on, mixed or off', () => {
  const tree = buildTree(files);
  const tasks = tree.find((node) => node.path === 'lib')?.children.find((node) => node.path === 'lib/features')?.children
    .find((node) => node.path === 'lib/features/tasks') as NonNullable<ReturnType<typeof buildTree>[number]>;

  const all = buildSelectionView(files, tree, EMPTY_SELECTION).counts.get('lib/features/tasks');
  assert.deepEqual(all, { on: 2, total: 2 });

  const one = withPaths(EMPTY_SELECTION, [pathsUnder(tasks)[0] as string], false);
  assert.deepEqual(buildSelectionView(files, tree, one).counts.get('lib/features/tasks'), { on: 1, total: 2 });

  const none = withPaths(EMPTY_SELECTION, pathsUnder(tasks), false);
  assert.deepEqual(buildSelectionView(files, tree, none).counts.get('lib/features/tasks'), { on: 0, total: 2 });
});

test('All and None cover every text file and nothing else', () => {
  const tree = buildTree(files);
  const none = withPaths(everything(), textPaths(files), false);
  assert.equal(buildSelectionView(files, tree, none).filesSelected, 0);

  const back = everything();
  assert.equal(buildSelectionView(files, tree, back).filesSelected, textPaths(files).length);
});
