import { readFile } from 'node:fs/promises';
import type { RepoSnapshot, RepoSource, FetchOptions } from '../src/domain/ports/repo-source.ts';
import type { RepoRef } from '../src/domain/values/repo-ref.ts';

/** Dev-only source: feed the pipeline a tarball already on disk. */
export class LocalArchiveSource implements RepoSource {
  private readonly tarball: string;
  private readonly commit: string;
  private readonly defaultBranch: string;

  constructor(tarball: string, commit: string, defaultBranch: string) {
    this.tarball = tarball;
    this.commit = commit;
    this.defaultBranch = defaultBranch;
  }

  async fetchSnapshot(_ref: RepoRef, _options: FetchOptions = {}): Promise<RepoSnapshot> {
    return {
      commit: this.commit,
      defaultBranch: this.defaultBranch,
      archive: new Uint8Array(await readFile(this.tarball)),
    };
  }
}
