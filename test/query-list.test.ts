import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQueryList } from '../src/domain/services/query-list.ts';

test('newlines, commas, spaces, semicolons and pipes all separate', () => {
  assert.deepEqual(parseQueryList('a.ts\nb.ts\nc.ts'), ['a.ts', 'b.ts', 'c.ts']);
  assert.deepEqual(parseQueryList('a.ts, b.ts,c.ts'), ['a.ts', 'b.ts', 'c.ts']);
  assert.deepEqual(parseQueryList('a.ts b.ts\tc.ts'), ['a.ts', 'b.ts', 'c.ts']);
  assert.deepEqual(parseQueryList('a.ts;b.ts| c.ts'), ['a.ts', 'b.ts', 'c.ts']);
});

test('windows line endings and the arabic comma separate too', () => {
  assert.deepEqual(parseQueryList('a.ts\r\nb.ts\r\nc.ts'), ['a.ts', 'b.ts', 'c.ts']);
  assert.deepEqual(parseQueryList('a.ts، b.ts،c.ts'), ['a.ts', 'b.ts', 'c.ts']);
});

test('quoted names keep their spaces and stay one item', () => {
  assert.deepEqual(parseQueryList('"my file.ts" other.ts'), ['my file.ts', 'other.ts']);
  assert.deepEqual(parseQueryList("'my file.ts'\n`third file.ts`"), ['my file.ts', 'third file.ts']);
});

test('wrapping characters and trailing punctuation are stripped', () => {
  assert.deepEqual(parseQueryList('[a.ts] (b.ts) {c.ts}'), ['a.ts', 'b.ts', 'c.ts']);
  assert.deepEqual(parseQueryList('a.ts, b.ts. c.ts;'), ['a.ts', 'b.ts', 'c.ts']);
});

test('case, leading ./ and leading / are normalised away', () => {
  assert.deepEqual(parseQueryList('./Lib/Main.Dart\n/lib/app.ts'), ['lib/main.dart', 'lib/app.ts']);
});

test('duplicates collapse, keeping first-seen order', () => {
  assert.deepEqual(parseQueryList('b.ts a.ts B.TS ./b.ts'), ['b.ts', 'a.ts']);
});

test('empty input and separator-only input give nothing', () => {
  assert.deepEqual(parseQueryList(''), []);
  assert.deepEqual(parseQueryList('   \n\t,,،|  '), []);
});

test('a single plain word parses to exactly one query', () => {
  assert.deepEqual(parseQueryList('  main.dart '), ['main.dart']);
});

test('twenty names in mixed separators all survive', () => {
  const raw = Array.from({ length: 20 }, (_, index) => `file-${index}.ts`).join('\n, ');
  assert.equal(parseQueryList(raw).length, 20);
});
