import { RepoRef } from '../../domain/values/repo-ref.ts';
import { TarGzExtractor } from '../archive/tar-extractor.ts';
import { createZip } from '../zip/zip-writer.ts';
import { apiBaseUrl } from '../../presentation/config/api.ts';
import { fetchRawFile, mapLimit } from './github-api.ts';
import type { RepoSnapshot } from '../../domain/ports/repo-source.ts';
import type { ZipProgress, ZipResult } from './folder-zip.ts';
import { WorkerRepoSource } from './worker-repo-source.ts';

/** Swappable for tests, so the whole path runs without a network. */
export interface SelectionZipDeps {
  readonly readFile?: (owner: string, name: string, commit: string, path: string, signal?: AbortSignal) => Promise<Uint8Array>;
  readonly snapshot?: (ref: RepoRef, signal?: AbortSignal) => Promise<RepoSnapshot>;
}

/**
 * One tarball only when the ticked bytes are most of the repository anyway: below that,
 * one request per file is smaller and starts downloading immediately.
 */
const TARBALL_SHARE = 0.6;
const TARBALL_MIN_BYTES = 4 * 1024 * 1024;
const CONCURRENCY = 12;

export interface SelectionSize {
  /** Sum of the ticked files' sizes, from the tree listing. */
  readonly tickedBytes: number;
  /** Sum of every file in the repository, from the same listing. */
  readonly repoBytes: number;
}

/** True when the selection is so large that the archive is the cheaper route. */
export function wantsTarball(paths: readonly string[], size?: SelectionSize): boolean {
  if (size === undefined) return paths.length > 400;
  if (size.tickedBytes < TARBALL_MIN_BYTES) return false;
  return size.repoBytes > 0 && size.tickedBytes / size.repoBytes > TARBALL_SHARE;
}

/**
 * Download as-is. A handful of ticked files are fetched one by one from
 * raw.githubusercontent.com, which is a few small requests; a big selection takes one
 * tarball through the Worker and picks the paths out of it. Both report progress on
 * every step, so the button never sits on 0 for the whole run.
 */
export async function zipSelection(
  ref: RepoRef,
  commit: string,
  paths: readonly string[],
  fileName: string,
  onProgress: (progress: ZipProgress) => void = () => {},
  signal?: AbortSignal,
  deps: SelectionZipDeps = {},
  size?: SelectionSize,
): Promise<ZipResult> {
  const readFile = deps.readFile ?? fetchRawFile;
  const snapshot = deps.snapshot ?? ((ref: RepoRef, inner?: AbortSignal) => new WorkerRepoSource(apiBaseUrl()).fetchSnapshot(ref, { signal: inner }));
  if (paths.length === 0) throw new Error('Nothing is ticked.');

  let entries: { name: string; bytes: Uint8Array }[];
  if (!wantsTarball(paths, size)) {
    onProgress({ done: 0, total: paths.length });
    let done = 0;
    const bodies = await mapLimit(paths, CONCURRENCY, async (path) => {
      const bytes = await readFile(ref.owner, ref.name, commit, path, signal);
      done += 1;
      onProgress({ done, total: paths.length });
      return bytes;
    });
    entries = paths.map((path, index) => ({ name: path, bytes: bodies[index] as Uint8Array }));
  } else {
    onProgress({ done: 0, total: paths.length + 1, note: 'downloading the repository archive' });
    const fetched = await snapshot(RepoRef.of(ref.owner, ref.name, commit), signal);
    onProgress({ done: 1, total: paths.length + 1 });
    const files = await new TarGzExtractor().extract(fetched.archive);
    const byPath = new Map(files.map((file) => [file.path, file.bytes]));
    const chosen = paths.filter((path) => byPath.has(path));
    entries = chosen.map((path) => ({ name: path, bytes: byPath.get(path) as Uint8Array }));
    onProgress({ done: entries.length + 1, total: paths.length + 1 });
  }

  const zipped = await createZip(entries, { storeAbove: 256 * 1024 });
  const bytes = entries.reduce((sum, entry) => sum + entry.bytes.length, 0);
  return { blob: new Blob([zipped as BlobPart], { type: 'application/zip' }), fileName, files: entries.length, bytes };
}
