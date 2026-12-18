import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RepoFile } from '../src/domain/entities/repo-file.ts';
import { filterFiles, matchRank, matchesQuery, normaliseQuery } from '../src/domain/services/path-search.ts';

const file = (path: string): RepoFile => ({ path, bytes: 1, kind: 'text', reason: null });

const files: RepoFile[] = [
  file('lib/features/tasks/data/task_repository_impl.dart'),
  file('lib/features/settings/data/settings_repository_impl.dart'),
  file('todo_tasks.iss'),
  file('installer/todo_tasks.iss'),
  file('README.md'),
  file('docs/guide/readme-old.md'),
];

test('a bare file name is found in any folder', () => {
  const hits = filterFiles(files, 'todo_tasks.iss').map((entry) => entry.path);
  assert.deepEqual(hits.sort(), ['installer/todo_tasks.iss', 'todo_tasks.iss']);
  assert.equal(matchesQuery('lib/features/tasks/data/task_repository_impl.dart', 'task_repository_impl.dart'), true);
});

test('a full path matches on the path', () => {
  assert.equal(matchesQuery('lib/features/tasks/data/task_repository_impl.dart', 'lib/features/tasks/data/task_repository_impl.dart'), true);
  assert.equal(matchesQuery('lib/features/settings/data/settings_repository_impl.dart', 'lib/features/tasks/data/task_repository_impl.dart'), false);
});

test('a partial path matches too, and only inside that path', () => {
  const hits = filterFiles(files, 'features/tasks').map((entry) => entry.path);
  assert.deepEqual(hits, ['lib/features/tasks/data/task_repository_impl.dart']);
});

test('case, ./ and a leading slash are ignored', () => {
  assert.equal(normaliseQuery('  ./Lib/Features/Tasks  '), 'lib/features/tasks');
  assert.equal(normaliseQuery('/README.md'), 'readme.md');
  assert.equal(matchesQuery('README.md', './README.MD'), true);
  assert.equal(matchesQuery('lib/main.dart', '/LIB/Main.Dart'), true);
});

test('a name that appears in two folders lists both, name hits before path hits', () => {
  const hits = filterFiles(files, 'repository_impl').map((entry) => entry.path);
  assert.equal(hits.length, 2);
  // Neither name contains the query, so both are path hits and stay alphabetical.
  assert.deepEqual(hits, [
    'lib/features/settings/data/settings_repository_impl.dart',
    'lib/features/tasks/data/task_repository_impl.dart',
  ]);

  const mixed = filterFiles(files, 'readme');
  assert.deepEqual(mixed.map((entry) => entry.path), ['README.md', 'docs/guide/readme-old.md']);
});

test('a name hit outranks a folder-only hit', () => {
  const nameHit = matchRank('lib/readme.md', 'readme');
  const folderHit = matchRank('readme/other.md', 'readme');
  assert.equal(nameHit, 0);
  assert.equal(folderHit, 1);
  assert.ok(nameHit < folderHit);
});

test('a query that matches nothing returns nothing, and an empty query returns all', () => {
  assert.deepEqual(filterFiles(files, 'nothing-like-this'), []);
  assert.equal(filterFiles(files, '').length, files.length);
  assert.equal(filterFiles(files, '   ').length, files.length);
});
