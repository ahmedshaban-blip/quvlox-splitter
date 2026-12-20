import type { FetchOptions, RepoSnapshot, RepoSource } from '../../domain/ports/repo-source.ts';
import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { buildTar } from '../archive/tar-writer.ts';
import { ApiUnavailable, defaultBranchOf, fetchRawFile, listTree, mapLimit } from './github-api.ts';

const CONCURRENCY = 8;

/**
 * Public repositories straight from GitHub to the browser: one tree listing, then the
 * files from raw.githubusercontent.com. Nothing goes through the Worker, which is what
 * made the old tarball step slow. Throws ApiUnavailable for the caller to fall back.
 */
export class FastRepoSource implements RepoSource {
  async fetchSnapshot(ref: RepoRef, options: FetchOptions = {}): Promise<RepoSnapshot> {
    const token = options.token?.trim() || undefined;
    const branch = ref.branch === 'HEAD' ? await defaultBranchOf(ref.owner, ref.name, token, options.signal) : ref.branch;
    const listing = await listTree(ref.owner, ref.name, branch, token, options.signal);
    if (listing.truncated) throw new ApiUnavailable('tree listing truncated', 0);
    if (listing.files.length === 0) throw new ApiUnavailable('no files in tree', 0);
    const bodies = await mapLimit(listing.files, CONCURRENCY, (entry) =>
      fetchRawFile(ref.owner, ref.name, listing.commit, entry.path, options.signal),
    );
    const archive = buildTar(listing.files.map((entry, index) => ({ path: entry.path, bytes: bodies[index] as Uint8Array })));
    return { commit: listing.commit, defaultBranch: branch, archive };
  }
}
