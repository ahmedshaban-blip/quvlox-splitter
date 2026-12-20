import { branchCandidatesFrom, parseRepoUrl } from './repo-url-parser.ts';

export interface FolderTarget {
  readonly owner: string;
  readonly name: string;
  /** Longest-first guesses for the branch, taken from everything after /tree/. */
  readonly branchCandidates: readonly string[];
  /** Everything after /tree/, so the folder is the part left once a branch matches. */
  readonly remainder: string | null;
}

/** A repo or folder link, with the branch still unresolved. */
export function parseFolderUrl(raw: string): FolderTarget {
  const parsed = parseRepoUrl(raw, '');
  return {
    owner: parsed.ref.owner,
    name: parsed.ref.name,
    branchCandidates: parsed.branchCandidates,
    remainder: parsed.treeRemainder,
  };
}

export interface ResolvedTarget {
  readonly branch: string;
  /** null means the whole repository. */
  readonly folder: string | null;
}

/**
 * Walk the candidates longest-first and take the first the repository agrees is a
 * ref; whatever is left of the URL is the folder. Returns null when no candidate is a ref.
 */
export function resolveTarget(
  target: FolderTarget,
  isRef: (candidate: string) => boolean,
  defaultBranch: string,
): ResolvedTarget | null {
  if (target.branchCandidates.length === 0) return { branch: defaultBranch, folder: null };
  for (const candidate of target.branchCandidates) {
    if (!isRef(candidate)) continue;
    const rest = target.remainder && target.remainder.length > candidate.length
      ? target.remainder.slice(candidate.length + 1)
      : '';
    return { branch: candidate, folder: rest === '' ? null : rest };
  }
  return null;
}

/** True when the link points at a file rather than a folder. */
export function pointsAtFile(folder: string | null, paths: readonly string[]): boolean {
  return folder !== null && paths.includes(folder);
}

/** Paths inside a folder, or every path when the link is a whole repo. */
export function filesUnder(paths: readonly string[], folder: string | null): string[] {
  if (folder === null || folder === '') return [...paths];
  const prefix = `${folder}/`;
  return paths.filter((path) => path.startsWith(prefix));
}

/** Everything after /tree/ that is not a ref, given the candidates already known. */
export function folderFrom(target: FolderTarget, branch: string): string | null {
  const remainder = target.remainder;
  if (!remainder || remainder.length <= branch.length) return null;
  const rest = remainder.slice(branch.length + 1);
  return rest === '' ? null : rest;
}

export { branchCandidatesFrom };

/**
 * The listing a folder link should show: only the files under that folder, with
 * their repository paths kept. null when the folder holds nothing, so the caller
 * can say the folder is not there instead of quietly listing the whole repository.
 */
export function listingUnder(
  paths: readonly string[],
  sizes: ReadonlyMap<string, number>,
  folder: string | null,
): { paths: string[]; sizes: Map<string, number> } | null {
  if (folder === null) return { paths: [...paths], sizes: new Map(sizes) };
  const inside = filesUnder(paths, folder);
  if (inside.length === 0) return null;
  return { paths: inside, sizes: new Map(inside.map((path) => [path, sizes.get(path) ?? 0])) };
}
