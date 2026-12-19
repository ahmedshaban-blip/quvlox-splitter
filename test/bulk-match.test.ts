import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RepoFile } from '../src/domain/entities/repo-file.ts';
import { matchBulk } from '../src/domain/services/bulk-match.ts';
import { filterFiles } from '../src/domain/services/path-search.ts';

const file = (path: string): RepoFile => ({ path, bytes: 1, kind: 'text', reason: null });

const files: RepoFile[] = [
  file('app.tsx'),
  file('my-app.tsx'),
  file('src/app.tsx'),
  file('lib/auth/index.ts'),
  file('lib/billing/index.ts'),
  file('src/auth/index.ts'),
  file('lib/auth/session.ts'),
  file('README.md'),
];

test('a bare name matches in every folder', () => {
  const result = matchBulk(files, ['session.ts']);
  assert.deepEqual(result.matched.map((entry) => entry.path), ['lib/auth/session.ts']);
  assert.deepEqual(result.notFound, []);
  assert.deepEqual(result.ambiguous, []);
});

test('exact file name wins over a substring hit', () => {
  const result = matchBulk(files, ['app.tsx']);
  assert.deepEqual(result.matched.map((entry) => entry.path), ['app.tsx']);
});

test('a query with a slash is a path, and a suffix works', () => {
  const result = matchBulk(files, ['auth/index.ts']);
  assert.deepEqual(result.matched.map((entry) => entry.path), ['lib/auth/index.ts', 'src/auth/index.ts']);
  assert.deepEqual(result.ambiguous.map((entry) => entry.query), ['auth/index.ts']);
});

test('an exact full path beats the suffix rule', () => {
  const result = matchBulk(files, ['src/auth/index.ts']);
  assert.deepEqual(result.matched.map((entry) => entry.path), ['src/auth/index.ts']);
});

test('ambiguous and notFound are reported per query', () => {
  const result = matchBulk(files, ['index.ts', 'nope.ts', 'README.md']);
  assert.deepEqual(result.ambiguous.map((entry) => [entry.query, entry.paths.length]), [['index.ts', 3]]);
  assert.deepEqual(result.notFound, ['nope.ts']);
  assert.deepEqual(result.perQuery.map((entry) => entry.query), ['index.ts', 'readme.md']);
});

test('matched is deduplicated and sorted by path', () => {
  const result = matchBulk(files, ['index.ts', 'lib/auth/index.ts', 'session.ts']);
  const paths = result.matched.map((entry) => entry.path);
  assert.deepEqual(paths, [...paths].sort());
  assert.equal(new Set(paths).size, paths.length);
});

test('twenty names resolve in one pass', () => {
  const many = Array.from({ length: 1200 }, (_, index) => file(`pkg/${index % 40}/file-${index}.ts`));
  const queries = Array.from({ length: 20 }, (_, index) => `file-${index}.ts`);
  const result = matchBulk(many, queries);
  assert.equal(result.matched.length, 20);
  assert.deepEqual(result.notFound, []);
});

test('a single query matches what filterFiles returns', () => {
  const single = matchBulk(files, ['index.ts']).matched.map((entry) => entry.path).sort();
  const legacy = filterFiles(files, 'index.ts').map((entry) => entry.path).sort();
  assert.deepEqual(single, legacy);
});

test('a name ending in a slash is a folder, not a substring', () => {
  const tree = [file('A/a.dart'), file('A/nested/deep.dart'), file('lib/a/x.dart'), file('beta/a.dart'), file('README.md')];
  const result = matchBulk(tree, ['A/']);
  assert.deepEqual(result.matched.map((entry) => entry.path), ['A/a.dart', 'A/nested/deep.dart', 'lib/a/x.dart']);
  assert.equal(result.notFound.length, 0);
});

test('two paths that differ only by case both come back, and count as ambiguous', () => {
  const tree = [file('A/a.dart'), file('a/a.dart'), file('README.md')];
  const result = matchBulk(tree, ['A/a.dart']);
  assert.deepEqual(result.matched.map((entry) => entry.path), ['A/a.dart', 'a/a.dart']);
  assert.deepEqual(result.ambiguous.map((entry) => [entry.query, entry.paths.length]), [['a/a.dart', 2]]);
});

test('no queries means nothing matched', () => {
  const result = matchBulk(files, []);
  assert.deepEqual(result.matched, []);
  assert.deepEqual(result.notFound, []);
});
