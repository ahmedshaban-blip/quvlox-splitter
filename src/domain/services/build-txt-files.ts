import type { RepoFile } from '../entities/repo-file.ts';
import type { SourceFile } from '../entities/source-file.ts';
import type { TxtBuild, TxtEntry, TxtNaming } from '../entities/txt-file.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import { sha256HexBytes } from './hashing.ts';
import { humanSize } from './human-size.ts';
import { SMALL_EXCLUSION, stamp, type ChoiceExclusion } from './manifest-json.ts';

export interface TxtBuildInput {
  readonly meta: RunMeta;
  readonly files: readonly RepoFile[];
  readonly entries: readonly SourceFile[];
  readonly chosen: readonly string[];
  readonly naming: TxtNaming;
  readonly now: Date;
}

/** A source path becomes a .txt beside its own name, so nothing collides. */
export function deliveredPathOf(path: string, naming: TxtNaming): string {
  return naming === 'convert' ? `${path}.txt` : path;
}

/**
 * One .txt per file, copied byte for byte: no header, no separator, no rewrite.
 * Nothing is decoded, so CRLF and odd encodings survive exactly as they were.
 */
export async function buildTxtFiles(input: TxtBuildInput): Promise<TxtBuild> {
  const wanted = new Set(input.chosen);
  const byPath = new Map(input.entries.map((entry) => [entry.path, entry]));
  const chosenFiles = input.files.filter((file) => file.kind === 'text' && wanted.has(file.path));

  const entries: TxtEntry[] = [];
  const contents = new Map<string, Uint8Array>();
  for (const file of chosenFiles) {
    const source = byPath.get(file.path);
    if (!source) continue;
    const deliveredPath = deliveredPathOf(file.path, input.naming);
    entries.push({ path: file.path, deliveredPath, bytes: source.bytes.length, sha256: await sha256HexBytes(source.bytes) });
    contents.set(deliveredPath, source.bytes);
  }

  // Re-read what will be zipped and hash it again, so a mapping mistake cannot pass.
  let verified = entries.length === chosenFiles.length;
  for (const entry of entries) {
    const copy = contents.get(entry.deliveredPath);
    if (!copy || copy.length !== entry.bytes || (await sha256HexBytes(copy)) !== entry.sha256) verified = false;
  }

  const leftOut = input.files.filter((file) => file.kind === 'text' && !wanted.has(file.path));
  const excluded: ChoiceExclusion | null = leftOut.length === 0
    ? null
    : {
        files: leftOut.length,
        bytes: leftOut.reduce((sum, file) => sum + file.bytes, 0),
        paths: leftOut.map((file) => file.path),
      };
  const binaryFiles = input.files.filter((file) => file.kind === 'binary').map((file) => ({ path: file.path, bytes: file.bytes }));
  const skippedFiles = input.files
    .filter((file) => file.kind === 'skipped')
    .map((file) => ({ path: file.path, reason: file.reason ?? 'filtered out' }));
  const bytes = entries.reduce((sum, entry) => sum + entry.bytes, 0);

  const manifest = {
    repo: input.meta.repo,
    branch: input.meta.branch,
    commit: input.meta.commit,
    source: input.meta.source,
    tool: 'quvlox-splitter 2.0',
    generated_at: stamp(input.now),
    mode: 'one-file-each',
    naming: input.naming === 'convert' ? 'convert-to-txt' : 'keep-original-extension',
    totals: {
      files: entries.length,
      content_bytes: bytes,
      files_binary: binaryFiles.length,
      files_skipped: skippedFiles.length,
    },
    ...(excluded ? { excluded_by_choice: choiceRecord(excluded) } : {}),
    files: entries.map((entry) => ({
      path: entry.path,
      delivered_path: entry.deliveredPath,
      bytes: entry.bytes,
      sha256: entry.sha256,
    })),
    binary_files: binaryFiles,
    skipped_files: skippedFiles,
  };

  const namingLine = input.naming === 'convert'
    ? 'one file each, converted to .txt, content copied byte for byte'
    : 'one file each, original name and extension kept, content copied byte for byte';
  const lines = [
    `# Manifest: ${input.meta.repo}`,
    '',
    `- mode: ${namingLine}`,
    `- branch: ${input.meta.branch ?? '(default)'}`,
    `- commit: ${input.meta.commit}`,
    `- files: ${entries.length}`,
    `- content: ${humanSize(bytes)}`,
    '',
    '| original | delivered | bytes | sha256 |',
    '| --- | --- | --- | --- |',
  ];
  for (const entry of entries) {
    lines.push(`| ${entry.path} | ${entry.deliveredPath} | ${entry.bytes} | ${entry.sha256.slice(0, 12)} |`);
  }
  if (excluded) {
    lines.push(
      '',
      '## Excluded by your choice',
      '',
      `${excluded.files} files (${humanSize(excluded.bytes)}) were left out, so this project is bigger than the files here.`,
    );
    if (excluded.paths.length <= SMALL_EXCLUSION) {
      for (const path of excluded.paths) lines.push(`- ${path}`);
    } else {
      lines.push('', 'The list is long, so only the count and size are recorded here.');
    }
  }
  if (binaryFiles.length > 0) {
    lines.push('', '## Skipped as binary', '');
    for (const file of binaryFiles) lines.push(`- ${file.path} (${humanSize(file.bytes)})`);
  }

  return {
    entries,
    naming: input.naming,
    contents,
    manifestJson: JSON.stringify(manifest, null, 2),
    manifestMarkdown: `${lines.join('\n')}\n`,
    bytes,
    binaryFiles,
    skippedFiles,
    excluded,
    verified,
  };
}

function choiceRecord(excluded: ChoiceExclusion): unknown {
  return {
    files: excluded.files,
    bytes: excluded.bytes,
    ...(excluded.paths.length <= SMALL_EXCLUSION ? { paths: [...excluded.paths] } : {}),
  };
}
