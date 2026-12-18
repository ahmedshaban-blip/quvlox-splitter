import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planParts } from '../src/domain/services/part-planner.ts';
import type { Section } from '../src/domain/entities/source-file.ts';

function section(path: string, size: number): Section {
  return { path, text: 'x'.repeat(size) };
}

test('packs whole files and starts a new part when the next would overflow', () => {
  const parts = planParts([section('a', 60), section('b', 60), section('c', 60)], 150);
  assert.equal(parts.length, 2);
  assert.deepEqual(parts[0]?.map((item) => item.path), ['a', 'b']);
  assert.deepEqual(parts[1]?.map((item) => item.path), ['c']);
});

test('never cuts a file that fits, even at an exact boundary', () => {
  const parts = planParts([section('a', 75), section('b', 75)], 150);
  assert.equal(parts.length, 1);
  assert.equal(parts[0]?.length, 2);
});

test('a file bigger than the chunk gets parts of its own, labelled', () => {
  const big = { path: 'big.txt', text: 'line\n'.repeat(1000) };
  const parts = planParts([section('a', 10), big, section('z', 10)], 2000);
  assert.equal(parts[0]?.[0]?.path, 'a');
  const splitParts = parts.filter((part) => part[0]?.path === 'big.txt');
  assert.ok(splitParts.length > 1);
  assert.equal(splitParts[0]?.[0]?.split, `1/${splitParts.length}`);
  assert.equal(parts.at(-1)?.[0]?.path, 'z');
});
