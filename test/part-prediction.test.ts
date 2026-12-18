import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RunMeta } from '../src/domain/entities/run-meta.ts';
import type { Section } from '../src/domain/entities/source-file.ts';
import { predictParts } from '../src/domain/services/part-prediction.ts';
import { planParts } from '../src/domain/services/part-planner.ts';
import { buildSection } from '../src/domain/services/section-format.ts';

const meta: RunMeta = { repo: 'https://github.com/o/r', branch: 'main', commit: 'a'.repeat(40), chunk: 2000, source: 'test' };

const sections: Section[] = [
  { path: 'a.dart', text: buildSection('a.dart', 'x'.repeat(900) + '\n') },
  { path: 'b.dart', text: buildSection('b.dart', 'y'.repeat(900) + '\n') },
  { path: 'c.dart', text: buildSection('c.dart', 'z'.repeat(4000) + '\n') },
];

test('the prediction is the count the planner will write', () => {
  for (const chunk of [1200, 2000, 4000, 8000]) {
    const predicted = predictParts(sections, chunk);
    assert.equal(predicted.parts, planParts(sections, chunk).length);
    assert.equal(predicted.sizes.length, predicted.parts);
  }
});

test('a file bigger than one part is counted as split, not hidden', () => {
  const predicted = predictParts(sections, 2000);
  assert.equal(predicted.splitFiles, 1);
  assert.ok(predicted.parts >= 3);
});

test('an empty selection predicts nothing rather than throwing', () => {
  const predicted = predictParts([], 2000);
  assert.equal(predicted.parts, 0);
  assert.deepEqual(predicted.sizes, []);
  assert.equal(predicted.splitFiles, 0);
  assert.equal(meta.chunk, 2000);
});
