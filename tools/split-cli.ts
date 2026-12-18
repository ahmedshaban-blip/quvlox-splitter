import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TarGzExtractor } from '../src/data/archive/tar-extractor.ts';
import { defaultSplitOptions } from '../src/domain/entities/split-options.ts';
import { splitRepository } from '../src/domain/services/split-repository.ts';
import { ChunkSize } from '../src/domain/values/chunk-size.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';
import { LocalArchiveSource } from './local-source.ts';

function arg(name: string, fallback = ''): string {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? fallback : (process.argv[index + 1] ?? fallback);
}

const tarball = arg('tarball');
const out = arg('out');
const [owner, name] = arg('slug').split('/');
const commit = arg('commit');
const branch = arg('branch', '');
const chunk = Number(arg('chunk', '150000'));
const libPrefix = arg('lib-prefix', '');

if (!tarball || !out || !owner || !name || !commit) {
  console.error('usage: split-cli --tarball F --out DIR --slug owner/name --commit SHA [--branch B] [--chunk N] [--lib-prefix P]');
  process.exit(1);
}

const options = {
  ...defaultSplitOptions(),
  chunk: ChunkSize.fromChars(chunk),
  libPrefix,
};
const repo = RepoRef.of(owner, name, branch === '' ? 'HEAD' : branch);
const result = await splitRepository(
  { repo, options },
  {
    source: new LocalArchiveSource(tarball, commit, branch),
    extractor: new TarGzExtractor(),
    progress: { emit: (p) => process.stderr.write(`[${p.stage}] ${JSON.stringify(p)}\n`) },
  },
);

await mkdir(out, { recursive: true });
for (const [file, text] of result.files) await writeFile(join(out, file), text, 'utf8');
console.log(JSON.stringify({ parts: result.parts.length, files: result.files.size, ok: result.verification.ok }));
