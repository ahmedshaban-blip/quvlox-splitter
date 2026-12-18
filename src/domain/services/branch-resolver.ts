export interface BranchMatch {
  readonly branch: string;
  /** Path after the branch in the link, when the link pointed inside the repo. */
  readonly subfolder: string | null;
}

/**
 * Walk the longest candidate first and take the first one that is a real ref.
 * "feat/mirroring-studio-modes" wins over "feat" because it is tried first.
 */
export function resolveBranchCandidates(
  candidates: readonly string[],
  refs: ReadonlySet<string>,
  remainder: string | null,
): BranchMatch | null {
  for (const candidate of candidates) {
    if (refs.has(candidate)) {
      const rest = remainder && remainder.length > candidate.length ? remainder.slice(candidate.length + 1) : '';
      return { branch: candidate, subfolder: rest === '' ? null : rest };
    }
  }
  return null;
}
