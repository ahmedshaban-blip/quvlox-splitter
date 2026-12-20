import { resolveLinkBranch } from '../../data/github/refs-client.ts';
import { parseRepoUrl } from '../../domain/services/repo-url-parser.ts';
import { apiBaseUrl } from '../config/api.ts';

export interface LinkBranchResult {
  readonly branch: string;
  readonly source: 'link' | null;
  readonly note: string;
}

/**
 * A /tree/ link names a branch only if the repository agrees, so the ladder is checked
 * against the real branch list. Null means the link carries no branch to resolve.
 */
export async function resolveBranchFromLink(repoUrl: string, token?: string): Promise<LinkBranchResult | null> {
  let parsed;
  try {
    parsed = parseRepoUrl(repoUrl, '');
  } catch {
    return null;
  }
  if (parsed.branchCandidates.length === 0) return null;
  const match = await resolveLinkBranch(
    apiBaseUrl(),
    parsed.ref.owner,
    parsed.ref.name,
    parsed.branchCandidates,
    parsed.treeRemainder,
    token,
  );
  if (match === null) return { branch: '', source: null, note: 'That link does not name a branch that exists. Pick one below.' };
  const note = match.subfolder
    ? `Branch ${match.branch} taken from the link. The path ${match.subfolder} in the link is ignored for now; the whole repository is split.`
    : `Branch ${match.branch} taken from the link. You can change it.`;
  return { branch: match.branch, source: 'link', note };
}
