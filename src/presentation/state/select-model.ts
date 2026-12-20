import type { Section } from '../../domain/entities/source-file.ts';
import type { SourceFile } from '../../domain/entities/source-file.ts';
import type { PreparedRepo } from '../../domain/services/prepare-repository.ts';
import { buildSection } from '../../domain/services/section-format.ts';
import { cpLength } from '../../domain/services/python-compat.ts';
import { toTextFile } from '../../domain/services/text-file-builder.ts';
import { buildSelectionView } from '../../domain/services/selection-view.ts';
import { predictParts } from '../../domain/services/part-prediction.ts';
import type { SelectionState } from '../../domain/services/selection-set.ts';
import { approxTokens } from '../../domain/values/token-estimate.ts';
import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { DEFAULT_CHUNK_CHARS } from '../../domain/values/chunk-size.ts';
import type { TxtNaming } from '../../domain/entities/txt-file.ts';
import type { FormState } from './form-state.ts';
import type { RunMode, SelectScreenState } from './select-state.ts';

/** The fetched tarball, decoded once so ticking a box never re-reads it. */
export interface PreparedCache {
  readonly repo: RepoRef;
  readonly prepared: PreparedRepo;
  readonly sections: ReadonlyMap<string, Section>;
  readonly allSections: readonly Section[];
  readonly chars: ReadonlyMap<string, number>;
}

export function cacheRepository(repo: RepoRef, prepared: PreparedRepo): PreparedCache {
  const byPath = new Map(prepared.entries.map((entry) => [entry.path, entry]));
  const sections = new Map<string, Section>();
  const allSections: Section[] = [];
  const chars = new Map<string, number>();
  for (const file of prepared.files) {
    if (file.kind !== 'text') continue;
    const entry = byPath.get(file.path) as SourceFile | undefined;
    if (!entry) continue;
    const text = toTextFile(entry);
    const section = { path: text.path, text: buildSection(text.path, text.body) };
    sections.set(file.path, section);
    allSections.push(section);
    chars.set(file.path, text.chars);
  }
  return { repo, prepared, sections, allSections, chars };
}

export function chunkChars(form: FormState): number {
  const kb = Number(form.chunkKb.replace(/[^0-9.]/g, ''));
  return Number.isFinite(kb) && kb > 0 ? Math.round(kb * 1000) : DEFAULT_CHUNK_CHARS;
}

/** Recompute everything the select screen shows, from the selection alone. */
export function buildSelectState(
  cache: PreparedCache,
  form: FormState,
  selection: SelectionState,
  mode: RunMode,
  naming: TxtNaming,
  error: string | null,
): SelectScreenState {
  const { prepared } = cache;
  const view = buildSelectionView(prepared.files, prepared.tree, selection);
  const chunk = chunkChars(form);
  const chosen: Section[] = [];
  let chars = 0;
  for (const file of prepared.files) {
    if (file.kind !== 'text' || !view.selected.has(file.path)) continue;
    const section = cache.sections.get(file.path);
    if (!section) continue;
    chosen.push(section);
    chars += cache.chars.get(file.path) ?? cpLength(section.text);
  }
  const prediction = mode === 'split' ? predictParts(chosen, chunk) : { parts: 0, sizes: [], chars, splitFiles: 0 };
  const everythingParts = mode === 'split'
    ? (view.filesSelected === prepared.textFiles ? prediction.parts : predictParts(cache.allSections, chunk).parts)
    : 0;

  return {
    status: 'selecting',
    form,
    mode,
    naming,
    files: prepared.files,
    tree: prepared.tree,
    selection,
    view,
    repo: {
      slug: `${cache.repo.owner}/${cache.repo.name}`,
      branch: cache.repo.branch === 'HEAD' ? prepared.snapshot.defaultBranch : cache.repo.branch,
      commit: prepared.snapshot.commit,
      filesScanned: prepared.entries.length,
      textFiles: prepared.textFiles,
      binaryFiles: prepared.binaryFiles,
      skippedFiles: prepared.skippedFiles,
      textBytes: prepared.textBytes,
    },
    totals: {
      files: view.filesSelected,
      bytes: view.bytesSelected,
      chars,
      tokens: approxTokens(chars),
      parts: prediction.parts,
      sizes: prediction.sizes,
      splitFiles: prediction.splitFiles,
      everythingParts,
    },
    error,
  };
}
