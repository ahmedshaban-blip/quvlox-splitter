import type { FileInfo, Section, SourceFile, TextFile } from '../entities/source-file.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import type { RunOutput } from '../entities/run-output.ts';
import type { PartRecord, PartSummary, Verification } from '../entities/records.ts';
import type { SplitOptions } from '../entities/split-options.ts';
import type { ProgressSink } from '../ports/progress-sink.ts';
import type { RepoRef } from '../values/repo-ref.ts';
import { buildRunFiles } from './run-files.ts';
import { buildRunOutput } from './run-output-builder.ts';
import { planParts } from './part-planner.ts';
import { writeParts } from './part-writer.ts';
import { buildSection } from './section-format.ts';
import { toFileInfo, toTextFile } from './text-file-builder.ts';
import { verifySet } from './verifier.ts';
import type { PreparedRepo } from './prepare-repository.ts';

export interface SplitChoice {
  /** Text paths to pack, in the order the manifest lists them. */
  readonly paths: readonly string[];
}

export interface SplitPreparedDependencies {
  readonly progress?: ProgressSink;
  readonly now?: () => Date;
}

/**
 * Pack the chosen files from an already-fetched tarball. Nothing here touches
 * the network, so picking files costs no GitHub request.
 */
export async function splitPrepared(
  prepared: PreparedRepo,
  request: { readonly repo: RepoRef; readonly options: SplitOptions; readonly choice: SplitChoice },
  deps: SplitPreparedDependencies,
): Promise<RunOutput> {
  const { options, repo, choice } = request;
  const progress = deps.progress;
  const wanted = new Set(choice.paths);
  const included = prepared.files.filter((file) => file.kind === 'text' && wanted.has(file.path)).map((file) => file.path);
  if (included.length === 0) {
    throw new Error('nothing is selected. Tick at least one file, or press All.');
  }
  const byPath = new Map(prepared.entries.map((entry) => [entry.path, entry]));
  const textFiles: TextFile[] = included.map((path) => toTextFile(byPath.get(path) as SourceFile));
  const sections: Section[] = textFiles.map((file) => ({ path: file.path, text: buildSection(file.path, file.body) }));
  const chars = textFiles.reduce((sum, file) => sum + file.chars, 0);
  const binary = prepared.files.filter((file) => file.kind === 'binary').map((file) => ({ path: file.path, bytes: file.bytes }));
  const skipped = prepared.files
    .filter((file) => file.kind === 'skipped')
    .map((file) => ({ path: file.path, reason: file.reason ?? 'filtered out' }));
  const leftOut = prepared.files.filter((file) => file.kind === 'text' && !wanted.has(file.path));
  const excludedByChoice = leftOut.length === 0
    ? undefined
    : {
        files: leftOut.length,
        bytes: leftOut.reduce((sum, file) => sum + file.bytes, 0),
        paths: leftOut.map((file) => file.path),
      };

  progress?.emit({ stage: 'splitting', textFiles: textFiles.length, charsPacked: 0 });
  const meta: RunMeta = {
    repo: `https://github.com/${repo.owner}/${repo.name}`,
    branch: repo.branch === 'HEAD' ? null : repo.branch,
    commit: prepared.snapshot.commit,
    chunk: options.chunk.chars,
    source: `codeload.github.com/${repo.slug}@${prepared.snapshot.commit}`,
  };

  const onPart = (part: number, total: number, currentPath: string): void => {
    progress?.emit({ stage: 'splitting', partsWritten: part, partsTotal: total, currentPath, textFiles: textFiles.length });
  };
  const full = await writeParts(planParts(sections, options.chunk.chars), 'full', meta, 'full parts', onPart);
  const libPaths = options.libPrefix ? included.filter((path) => path.startsWith(options.libPrefix)) : [];
  const lib = libPaths.length > 0
    ? await writeParts(
        planParts(sections.filter((section) => libPaths.includes(section.path)), options.chunk.chars),
        'lib-only',
        meta,
        'lib-only parts',
        onPart,
      )
    : { records: [], summaries: [], files: new Map<string, string>() };

  const files = new Map<string, string>([...full.files, ...lib.files]);
  const textByPath = new Map(textFiles.map((file) => [file.path, file.text]));
  const readPart = (name: string): string | undefined => files.get(name);

  progress?.emit({ stage: 'verifying', partsWritten: full.summaries.length });
  const fullStats = await verifySet({
    records: full.records,
    expectedPaths: included,
    readPart,
    sourceText: (path) => textByPath.get(path),
    label: 'full parts',
  });
  const libStats = libPaths.length > 0
    ? await verifySet({
        records: lib.records,
        expectedPaths: libPaths,
        readPart,
        sourceText: (path) => textByPath.get(path),
        label: 'lib-only parts',
      })
    : null;
  const sets = libStats ? [fullStats, libStats] : [fullStats];
  const verification: Verification = { ok: sets.every((set) => set.problems.length === 0), checked_against_source: true, sets };

  progress?.emit({ stage: 'manifest' });
  const records: PartRecord[] = [...full.records, ...lib.records];
  const parts: PartSummary[] = [...full.summaries, ...lib.summaries];
  const fileInfo: FileInfo[] = textFiles.map(toFileInfo);
  const verifySets = libStats
    ? [{ label: 'full parts', paths: included }, { label: 'lib-only parts', paths: libPaths }]
    : [{ label: 'full parts', paths: included }];
  const generated = buildRunFiles({
    meta,
    records,
    parts,
    fullParts: full.summaries,
    libParts: lib.summaries,
    binary,
    skipped,
    fileInfo,
    verification,
    verifySets,
    included,
    chars,
    excludedByChoice,
    fetchMode: prepared.fetchMode,
    now: (deps.now ?? (() => new Date()))(),
  });
  for (const [name, text] of generated) files.set(name, text);

  progress?.emit({ stage: 'done', partsWritten: full.summaries.length, textFiles: textFiles.length });

  return buildRunOutput({
    files,
    parts: full.summaries,
    libParts: lib.summaries,
    records,
    sections,
    fileInfo,
    included,
    verification,
    commit: prepared.snapshot.commit,
    defaultBranch: prepared.snapshot.defaultBranch,
    chars,
    filesScanned: prepared.entries.length,
    binarySkipped: prepared.binaryFiles,
  });
}
