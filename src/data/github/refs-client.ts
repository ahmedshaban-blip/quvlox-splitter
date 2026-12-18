import type { BranchMatch } from '../../domain/services/branch-resolver.ts';

/** Ask the Worker which candidate from a /tree/ link is a real ref. */
export async function resolveLinkBranch(
  baseUrl: string,
  owner: string,
  name: string,
  candidates: readonly string[],
  remainder: string | null,
  token?: string,
): Promise<BranchMatch | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const trimmed = (token ?? '').trim();
  if (trimmed !== '') headers.Authorization = `Bearer ${trimmed}`;
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/refs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ owner, name, candidates, remainder }),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { found: boolean; match: BranchMatch | null };
  return data.found ? data.match : null;
}
