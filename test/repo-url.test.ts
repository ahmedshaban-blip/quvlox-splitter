import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRepoUrl } from '../src/domain/services/repo-url-parser.ts';

test('accepts the shapes people paste', () => {
  assert.equal(parseRepoUrl('https://github.com/a/b', '').ref.slug, 'a/b');
  assert.equal(parseRepoUrl('github.com/a/b.git', '').ref.slug, 'a/b');
  assert.equal(parseRepoUrl('https://github.com/a/b/', '').ref.slug, 'a/b');
  assert.equal(parseRepoUrl('https://github.com/a/b/tree/feature/x', '').ref.branch, 'feature/x');
  assert.equal(parseRepoUrl('https://github.com/a/b', 'dev').ref.branch, 'dev');
});

test('empty branch means the default branch', () => {
  assert.equal(parseRepoUrl('https://github.com/a/b', '  ').ref.branch, 'HEAD');
});

test('rejects other hosts and half urls', () => {
  assert.throws(() => parseRepoUrl('https://gitlab.com/a/b', ''), /github\.com/);
  assert.throws(() => parseRepoUrl('https://github.com/a', ''), /owner and a repository/);
  assert.throws(() => parseRepoUrl('   ', ''), /Paste a GitHub/);
});
