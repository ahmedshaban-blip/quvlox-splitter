import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifySet } from '../src/domain/services/verifier.ts';
import { planParts } from '../src/domain/services/part-planner.ts';
import { writeParts } from '../src/domain/services/part-writer.ts';
import { buildSection } from '../src/domain/services/section-format.ts';
import type { RunMeta } from '../src/domain/entities/run-meta.ts';

const meta: RunMeta = { repo: 'https://github.com/o/r', branch: 'main', commit: 'a'.repeat(40), chunk: 150, source: 'test' };
const sources: Record<string, string> = {
  'a.txt': 'alpha\n',
  'b.txt': 'beta\n',
};
const sections = Object.entries(sources).map(([path, text]) => ({ path, text: buildSection(path, text) }));

async function run() {
  const written = await writeParts(planParts(sections, 150), 'full', meta, 'full parts');
  return written;
}

test('a clean run passes every check', async () => {
  const written = await run();
  const stats = await verifySet({
    records: written.records,
    expectedPaths: Object.keys(sources),
    readPart: (name) => written.files.get(name),
    sourceText: (path) => sources[path],
    label: 'full parts',
  });
  assert.deepEqual(stats.problems, []);
  assert.equal(stats.files_rejoined, 2);
  assert.equal(stats.chars_tiled, stats.chars_expected);
});

test('a corrupted part is caught, not waved through', async () => {
  const written = await run();
  const name = written.summaries[0]?.file as string;
  const original = written.files.get(name) as string;
  const corrupted = original.replace('alpha', 'alphX');
  const stats = await verifySet({
    records: written.records,
    expectedPaths: Object.keys(sources),
    readPart: (file) => (file === name ? corrupted : written.files.get(file)),
    sourceText: (path) => sources[path],
    label: 'full parts',
  });
  assert.equal(stats.problems.length > 0, true);
  assert.ok(stats.problems.some((problem) => problem.includes('content changed on disk')));
  assert.ok(stats.problems.some((problem) => problem.includes('does not match source')));
});

test('a missing part file is caught', async () => {
  const written = await run();
  const stats = await verifySet({
    records: written.records,
    expectedPaths: Object.keys(sources),
    readPart: () => undefined,
    sourceText: (path) => sources[path],
    label: 'full parts',
  });
  assert.ok(stats.problems.some((problem) => problem.startsWith('part file missing')));
});
