import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TarGzExtractor } from '../src/data/archive/tar-extractor.ts';
import { defaultSplitOptions } from '../src/domain/entities/split-options.ts';
import { prepareRepository } from '../src/domain/services/prepare-repository.ts';
import { ChunkSize } from '../src/domain/values/chunk-size.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';
import type { RepoSnapshot, RepoSource } from '../src/domain/ports/repo-source.ts';
import { runStage } from '../src/presentation/state/run-stage.ts';
import { makeArchive } from './helpers/tar.ts';

const repo = RepoRef.of('ahmedshaban-blip', 'todo-tasks', 'main');
const options = { ...defaultSplitOptions(), chunk: ChunkSize.fromChars(2500) };
const sources: Record<string, string> = {
  'lib/main.dart': 'void main() {}\n',
  'lib/deep/util.dart': 'int add(int a, int b) => a + b;\n',
  'assets/logo.png': 'not really a png',
};

class FixedSource implements RepoSource {
  private readonly archive: Uint8Array;
  constructor(archive: Uint8Array) { this.archive = archive; }
  async fetchSnapshot(): Promise<RepoSnapshot> {
    return { commit: 'b'.repeat(40), defaultBranch: 'main', archive: this.archive };
  }
}

async function prepared() {
  const archive = await makeArchive('todo-tasks-main', sources);
  return prepareRepository({ repo, options }, { source: new FixedSource(archive), extractor: new TarGzExtractor() });
}

test('the run stage builds split files and a manifest for a chosen selection', async () => {
  const output = await runStage({
    prepared: await prepared(),
    repo,
    options,
    mode: 'split',
    naming: 'convert',
    paths: ['lib/main.dart', 'lib/deep/util.dart'],
    onProgress: () => {},
  });
  assert.equal(output.mode, 'split');
  if (output.mode !== 'split') return;
  const manifest = output.result.files.get('manifest.json') ?? '';
  assert.match(manifest, /lib\/main\.dart/);
  assert.equal(output.manifestHash.length, 64);
  assert.ok(output.zip.length > 0);
});

test('the run stage builds a txt zip with its own manifest', async () => {
  const output = await runStage({
    prepared: await prepared(),
    repo,
    options,
    mode: 'zip',
    naming: 'convert',
    paths: ['lib/main.dart'],
    onProgress: () => {},
  });
  assert.equal(output.mode, 'zip');
  if (output.mode !== 'zip') return;
  assert.equal(output.txt.entries.length, 1);
  assert.equal(output.txt.verified, true);
  assert.match(output.txt.manifestJson, /lib\/main\.dart\.txt/);
  assert.ok(output.zip.length > 0);
});

test('a selection of nothing is refused rather than producing an empty run', async () => {
  await assert.rejects(
    runStage({ prepared: await prepared(), repo, options, mode: 'split', naming: 'convert', paths: [], onProgress: () => {} }),
    /nothing is selected/,
  );
});
