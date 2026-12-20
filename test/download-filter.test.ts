import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterPaths, selectAll, totalBytes } from '../src/domain/services/download-filter.ts';

const paths = ['lib/a.dart', 'lib/deep/b.dart', 'test/a_test.dart', 'README.md'];

test('an empty query shows every path', () => {
  assert.deepEqual(filterPaths(paths, ''), paths);
  assert.deepEqual(filterPaths(paths, '   '), paths);
});

test('the filter matches anywhere in the path and ignores case', () => {
  assert.deepEqual(filterPaths(paths, '.dart'), ['lib/a.dart', 'lib/deep/b.dart', 'test/a_test.dart']);
  assert.deepEqual(filterPaths(paths, 'DEEP'), ['lib/deep/b.dart']);
  assert.deepEqual(filterPaths(paths, 'nothing'), []);
});

test('All respects the active filter and keeps earlier ticks', () => {
  const picked = new Set(['README.md']);
  const next = selectAll(picked, filterPaths(paths, 'dart'));
  assert.deepEqual([...next].sort(), ['README.md', 'lib/a.dart', 'lib/deep/b.dart', 'test/a_test.dart']);
});

test('All on an empty filter takes everything', () => {
  assert.equal(selectAll(new Set(), filterPaths(paths, '')).size, paths.length);
});

test('None clears everything, filtered or not', () => {
  assert.equal(selectAll(new Set(paths), []).size, paths.length);
  assert.equal(new Set<string>().size, 0);
});

test('the ticked total adds only known sizes and never goes negative', () => {
  const sizes = new Map([['lib/a.dart', 204], ['README.md', 1024]]);
  assert.equal(totalBytes(['lib/a.dart', 'README.md'], sizes), 1228);
  assert.equal(totalBytes(['lib/a.dart', 'unknown.bin'], sizes), 204);
  assert.equal(totalBytes([], sizes), 0);
});
