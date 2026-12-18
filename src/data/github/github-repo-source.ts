import type { RepoSnapshot, RepoSource, FetchOptions } from '../../domain/ports/repo-source.ts';
import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { fetchRefAdvertisement, fetchTarball, PUBLIC_GITHUB, type GitHubEndpoints } from './codeload-client.ts';
import { RepoAccessError } from './http-errors.ts';
import { parseRefAdvertisement, resolveRef } from './ref-resolver.ts';

/** Resolves the branch to a commit, then pulls that commit as a single tarball. */
export class GitHubRepoSource implements RepoSource {
  private readonly endpoints: GitHubEndpoints;

  constructor(endpoints: GitHubEndpoints = PUBLIC_GITHUB) {
    this.endpoints = endpoints;
  }

  async fetchSnapshot(ref: RepoRef, options: FetchOptions = {}): Promise<RepoSnapshot> {
    const advertisement = await fetchRefAdvertisement(ref, this.endpoints, options.token, options.signal);
    const refs = parseRefAdvertisement(advertisement);
    const commit = resolveRef(refs, ref.branch);
    if (!commit) {
      throw new RepoAccessError(`Branch "${ref.branch}" does not exist on ${ref.slug}.`, 404);
    }
    const archive = await fetchTarball(ref, commit, this.endpoints, options.token, options.signal);
    return { commit, defaultBranch: refs.defaultBranch, archive };
  }
}
