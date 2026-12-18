import type { FileInfo, Section, SourceFile, TextFile } from '../entities/source-file.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import type { RunOutput } from '../entities/run-output.ts';
import type { PartRecord, PartSummary, Verification } from '../entities/records.ts';
import type { SplitOptions } from '../entities/split-options.ts';
import type { ArchiveExtractor } from '../ports/archive-extractor.ts';
import type { ProgressSink } from '../ports/progress-sink.ts';
import type { RepoSource } from '../ports/repo-source.ts';
import type { RepoRef } from '../values/repo-ref.ts';
import { selectFiles } from './file-selector.ts';
import { buildRunFiles } from './run-files.ts';
import { buildRunOutput } from './run-output-builder.ts';
import { planParts } from './part-planner.ts';
import { writeParts } from './part-writer.ts';
import { buildSection } from './section-format.ts';
import { toFileInfo, toTextFile } from './text-file-builder.ts';
import { verifySet } from './verifier.ts';

export interface SplitDependencies {
  readonly source: RepoSource;
  readonly extractor: ArchiveExtractor;
  readonly progress?: ProgressSink;
  readonly now?: () => Date;
}

export interface SplitRequest {
  readonly repo: RepoRef;
  readonly options: SplitOptions;
  readonly token?: string;
  readonly signal?: AbortSignal;
}

export async function splitRepository(request: SplitRequest, deps: SplitDependencies): Promise<RunOutput> {
  const { options, repo } = request;
  const progress = deps.progress;
  progress?.emit({ stage: 'fetching', message: repo.slug });

  const snapshot = await deps.source.fetchSnapshot(repo, { token: request.token, signal: request.signal });
  progress?.emit({ stage: 'extracting' });
  const entries = await deps.extractor.extract(snapshot.archive);
  const selection = selectFiles(entries, options);
  progress?.emit({
    stage: 'filtering',
    filesScanned: entries.length,
    textFiles: selection.included.length,
    binarySkipped: selection.binary.length,
  });
  if (selection.included.length === 0) {
    throw new Error('no text files matched. Loosen include/exclude and try again.');
  }

  const byPath = new Map(entries.map((entry) => [entry.path, entry]));
  const textFiles: TextFile[] = selection.included.map((path) => toTextFile(byPath.get(path) as SourceFile));
  const sections: Section[] = textFiles.map((file) => ({ path: file.path, text: buildSection(file.path, file.body) }));
  const chars = textFiles.reduce((sum, file) => sum + file.chars, 0);

  progress?.emit({ stage: 'splitting', textFiles: textFiles.length, charsPacked: 0 });
  const meta: RunMeta = {
    repo: `https://github.com/${repo.owner}/${repo.name}`,
    branch: repo.branch === 'HEAD' ? null : repo.branch,
    commit: snapshot.commit,
    chunk: options.chunk.chars,
    source: `codeload.github.com/${repo.slug}@${snapshot.commit}`,
  };

  const onPart = (part: number, total: number, currentPath: string): void => {
    progress?.emit({ stage: 'splitting', partsWritten: part, partsTotal: total, currentPath, textFiles: textFiles.length });
  };
  const full = await writeParts(planParts(sections, options.chunk.chars), 'full', meta, 'full parts', onPart);
  const libPaths = options.libPrefix ? selection.included.filter((path) => path.startsWith(options.libPrefix)) : [];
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
    expectedPaths: selection.included,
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
    ? [{ label: 'full parts', paths: selection.included }, { label: 'lib-only parts', paths: libPaths }]
    : [{ label: 'full parts', paths: selection.included }];
  const generated = buildRunFiles({
    meta,
    records,
    parts,
    fullParts: full.summaries,
    libParts: lib.summaries,
    binary: selection.binary,
    skipped: selection.skipped,
    fileInfo,
    verification,
    verifySets,
    included: selection.included,
    chars,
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
    included: selection.included,
    verification,
    commit: snapshot.commit,
    defaultBranch: snapshot.defaultBranch,
    chars,
    filesScanned: entries.length,
    binarySkipped: selection.binary.length,
  });
}
