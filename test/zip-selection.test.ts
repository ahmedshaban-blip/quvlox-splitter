import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planZip } from '../src/domain/services/zip-selection.ts';

const paths = [
  'README.md',
  'lib/main.dart',
  'lib/core/a.dart',
  'lib2/b.dart',
  'test/x_test.dart',
];

test('a ticked folder takes everything under it and nothing beside it', () => {
  const plan = planZip(paths, ['lib']);
  assert.deepEqual(plan.paths, ['lib/core/a.dart', 'lib/main.dart']);
});

test('a ticked file inside a ticked folder is not duplicated', () => {
  const plan = planZip(paths, ['lib', 'lib/main.dart']);
  assert.deepEqual(plan.paths, ['lib/core/a.dart', 'lib/main.dart']);
});

test('several folders and loose files combine, sorted, once each', () => {
  const plan = planZip(paths, ['test', 'README.md', 'lib/core', 'lib']);
  assert.deepEqual(plan.paths, ['README.md', 'lib/core/a.dart', 'lib/main.dart', 'test/x_test.dart']);
});

test('zip entry names mirror the repository paths', () => {
  const plan = planZip(paths, ['lib/core']);
  assert.deepEqual([...plan.entries.entries()], [['lib/core/a.dart', 'lib/core/a.dart']]);
});

test('an unknown pick contributes nothing', () => {
  const plan = planZip(paths, ['nope']);
  assert.deepEqual(plan.paths, []);
});
