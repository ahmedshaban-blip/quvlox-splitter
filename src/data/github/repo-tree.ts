import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { defaultBranchOf, listTree } from './github-api.ts';

export interface RepoTreeSummary {
  readonly commit: string;
  readonly defaultBranch: string;
  readonly files: readonly { readonly path: string; readonly size: number }[];
}

/**
 * The listing a text-only fetch works from: one recursive tree call at an immutable
 * commit, plus the repository's default branch so the manifest can name it.
 */
export async function listRepoTree(repo: RepoRef, token?: string, signal?: AbortSignal): Promise<RepoTreeSummary> {
  const branch = repo.branch === 'HEAD' ? await defaultBranchOf(repo.owner, repo.name, token, signal) : repo.branch;
  const listing = await listTree(repo.owner, repo.name, branch, token, signal);
  return { commit: listing.commit, defaultBranch: branch, files: listing.files };
}
