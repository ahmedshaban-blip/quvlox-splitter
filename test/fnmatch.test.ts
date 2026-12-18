import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fnmatchCase, matchesAny } from '../src/domain/services/fnmatch.ts';

test('star crosses slashes, like python fnmatch', () => {
  assert.equal(fnmatchCase('lib/a/b.dart', 'lib/*'), true);
  assert.equal(fnmatchCase('src/a.ts', '*.ts'), true);
  assert.equal(fnmatchCase('src/a.ts', 'src/*.md'), false);
});

test('question mark is one character', () => {
  assert.equal(fnmatchCase('a1', 'a?'), true);
  assert.equal(fnmatchCase('a12', 'a?'), false);
});

test('character classes work', () => {
  assert.equal(fnmatchCase('a1', 'a[0-9]'), true);
  assert.equal(fnmatchCase('ax', 'a[!0-9]'), true);
});

test('a pattern with no slash also matches the basename', () => {
  assert.equal(matchesAny('deep/dir/pubspec.lock', ['*.lock']), true);
  assert.equal(matchesAny('deep/dir/pubspec.lock', ['deep/*']), true);
  assert.equal(matchesAny('a.ts', ['*.md']), false);
});
