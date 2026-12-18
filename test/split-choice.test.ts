import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TarGzExtractor } from '../src/data/archive/tar-extractor.ts';
import { defaultSplitOptions } from '../src/domain/entities/split-options.ts';
import { prepareRepository } from '../src/domain/services/prepare-repository.ts';
import { splitPrepared } from '../src/domain/services/split-prepared.ts';
import { splitRepository } from '../src/domain/services/split-repository.ts';
import { textPaths } from '../src/domain/services/selection-set.ts';
import { ChunkSize } from '../src/domain/values/chunk-size.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';
import type { RepoSnapshot, RepoSource } from '../src/domain/ports/repo-source.ts';
import { makeArchive } from './helpers/tar.ts';

class FixedSource implements RepoSource {
  private readonly archive: Uint8Array;
  constructor(archive: Uint8Array) {
    this.archive = archive;
  }
  async fetchSnapshot(): Promise<RepoSnapshot> {
    return { commit: 'c0ffee'.padEnd(40, '0'), defaultBranch: 'main', archive: this.archive };
  }
}

const repo = RepoRef.of('ahmedshaban-blip', 'todo-tasks', 'main');
const options = { ...defaultSplitOptions(), chunk: ChunkSize.fromChars(2500) };
const request = { repo, options };
const now = () => new Date('2026-12-18T09:00:00Z');

const contents: Record<string, string> = {
  'lib/main.dart': 'void main() {}\n',
  'lib/features/tasks/task.dart': `class Task { final String id; }\n${'// pad\n'.repeat(40)}`,
  'lib/features/tasks/task_cubit.dart': `class TasksCubit {}\n${'// more\n'.repeat(60)}`,
  'test/task_test.dart': `void main() {}\n${'// test\n'.repeat(30)}`,
  'assets/readme.txt': 'asset\n',
  'pubspec.yaml': 'name: todo_tasks\n',
  'README.md': '# todo\n',
  'big/generated.dart': `${'final x = 1;\n'.repeat(400)}`,
};

async function setup() {
  const archive = await makeArchive('todo-tasks-main', contents);
  const source = new FixedSource(archive);
  const deps = { source, extractor: new TarGzExtractor(), now };
  return { deps };
}

test('choosing every file is byte-for-byte the one-shot run', async () => {
  const { deps } = await setup();
  const oneShot = await splitRepository(request, deps);
  const prepared = await prepareRepository(request, deps);
  const chosen = await splitPrepared(
    prepared,
    { repo, options, choice: { paths: textPaths(prepared.files) } },
    deps,
  );

  assert.deepEqual([...chosen.files.keys()].sort(), [...oneShot.files.keys()].sort());
  for (const [name, text] of oneShot.files) assert.equal(chosen.files.get(name), text, `${name} differs`);
  assert.equal(chosen.parts.length, oneShot.parts.length);
  assert.equal(chosen.verification.ok, true);
});

test('a full selection records no exclusions at all', async () => {
  const { deps } = await setup();
  const oneShot = await splitRepository(request, deps);
  const manifest = JSON.parse(oneShot.files.get('manifest.json') ?? '{}');
  assert.equal('excluded_by_choice' in manifest, false);
  assert.equal((oneShot.files.get('summary.txt') ?? '').includes('excluded by choice'), false);
});

test('a filtered run packs only what was ticked and says what was left out', async () => {
  const { deps } = await setup();
  const prepared = await prepareRepository(request, deps);
  const all = textPaths(prepared.files);
  const keep = all.filter((path) => !path.startsWith('test/') && !path.startsWith('assets/'));
  const leftOut = all.filter((path) => !keep.includes(path));

  const filtered = await splitPrepared(prepared, { repo, options, choice: { paths: keep } }, deps);
  const manifest = JSON.parse(filtered.files.get('manifest.json') ?? '{}');

  assert.equal(manifest.excluded_by_choice.files, leftOut.length);
  assert.equal(
    manifest.excluded_by_choice.bytes,
    leftOut.reduce((sum, path) => sum + new TextEncoder().encode(contents[path] as string).length, 0),
  );
  assert.deepEqual(manifest.excluded_by_choice.paths, leftOut);
  assert.equal(manifest.totals.files_included, keep.length);
  assert.deepEqual(
    [...new Set(manifest.files.map((record: { path: string }) => record.path))].sort(),
    [...keep].sort(),
  );

  const md = filtered.files.get('manifest.md') ?? '';
  assert.ok(md.includes('## Excluded by your choice'));
  const summary = filtered.files.get('summary.txt') ?? '';
  assert.ok(summary.includes(`excluded by choice: ${leftOut.length} files`));

  for (const [name, text] of filtered.files) {
    if (!name.startsWith('full-part-')) continue;
    for (const path of leftOut) assert.equal(text.includes(`## FILE: ${path}`), false, `${name} carries ${path}`);
  }
  assert.equal(filtered.verification.ok, true);
});

test('a long exclusion list is counted, not printed', async () => {
  const { deps } = await setup();
  const prepared = await prepareRepository(request, deps);
  const all = textPaths(prepared.files);
  const keep = all.slice(0, 1);
  const filtered = await splitPrepared(prepared, { repo, options, choice: { paths: keep } }, deps);
  const manifest = JSON.parse(filtered.files.get('manifest.json') ?? '{}');
  assert.equal(manifest.excluded_by_choice.files, all.length - 1);
  assert.equal(manifest.excluded_by_choice.paths.length, all.length - 1);
  assert.ok(manifest.excluded_by_choice.bytes > 0);
});

test('an empty choice is refused with a sentence, not a broken run', async () => {
  const { deps } = await setup();
  const prepared = await prepareRepository(request, deps);
  await assert.rejects(
    () => splitPrepared(prepared, { repo, options, choice: { paths: [] } }, deps),
    /nothing is selected/,
  );
});
