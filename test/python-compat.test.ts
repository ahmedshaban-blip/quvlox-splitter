import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareCodePoints, cpLength, cpSlice, pythonRound, splitLinesKeepEnds } from '../src/domain/services/python-compat.ts';

test('counts code points, not UTF-16 units', () => {
  assert.equal(cpLength('abc'), 3);
  assert.equal(cpLength('a😀b'), 3);
  assert.equal(cpSlice('a😀b', 1, 1), '😀');
});

test('rounds halves to even like python', () => {
  assert.equal(pythonRound(2.5), 2);
  assert.equal(pythonRound(3.5), 4);
  assert.equal(pythonRound(2.4), 2);
  assert.equal(pythonRound(-0.5), 0);
});

test('sorts by code point', () => {
  assert.equal(compareCodePoints('a', 'b'), -1);
  assert.equal(compareCodePoints('b', 'a'), 1);
  assert.equal(compareCodePoints('a', 'a'), 0);
  assert.equal(compareCodePoints('Z', 'a'), -1);
});

test('splitlines keeps every terminator python recognises', () => {
  assert.deepEqual(splitLinesKeepEnds('a\nb\r\nc\rd'), ['a\n', 'b\r\n', 'c\r', 'd']);
  assert.deepEqual(splitLinesKeepEnds('a\n'), ['a\n']);
  assert.deepEqual(splitLinesKeepEnds(''), []);
  assert.deepEqual(splitLinesKeepEnds('a\u2028b'), ['a\u2028', 'b']);
});
