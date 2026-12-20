import type { FetchOptions, RepoSnapshot, RepoSource } from '../../domain/ports/repo-source.ts';
import type { RepoRef } from '../../domain/values/repo-ref.ts';

export type FetchRoute = 'direct' | 'worker';

/**
 * Direct from GitHub when it can be, the Worker when it cannot: a token means a private
 * repository, and any refusal (403, 404, 429, CORS, truncated tree) falls back once.
 */
export class ResilientRepoSource implements RepoSource {
  private readonly fast: RepoSource;
  private readonly worker: RepoSource;
  private readonly onRoute: (route: FetchRoute, reason?: string) => void;

  constructor(fast: RepoSource, worker: RepoSource, onRoute: (route: FetchRoute, reason?: string) => void = () => {}) {
    this.fast = fast;
    this.worker = worker;
    this.onRoute = onRoute;
  }

  async fetchSnapshot(ref: RepoRef, options: FetchOptions = {}): Promise<RepoSnapshot> {
    if (options.token && options.token.trim() !== '') {
      this.onRoute('worker', 'token');
      return this.worker.fetchSnapshot(ref, options);
    }
    try {
      const snapshot = await this.fast.fetchSnapshot(ref, options);
      this.onRoute('direct');
      return snapshot;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      this.onRoute('worker', (error as Error).message);
      return this.worker.fetchSnapshot(ref, options);
    }
  }
}
