import { RepoRef } from '../../domain/values/repo-ref.ts';
import { TarGzExtractor } from '../archive/tar-extractor.ts';
import { createZip } from '../zip/zip-writer.ts';
import { apiBaseUrl } from '../../presentation/config/api.ts';
import { fetchRawFile, mapLimit } from './github-api.ts';
import type { ZipProgress, ZipResult } from './folder-zip.ts';
import { WorkerRepoSource } from './worker-repo-source.ts';

/** Past this many files, one tarball beats one request per file. */
const PER_FILE_LIMIT = 60;
const CONCURRENCY = 8;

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
): Promise<ZipResult> {
  if (paths.length === 0) throw new Error('Nothing is ticked.');
  onProgress({ done: 0, total: paths.length });

  let entries: { name: string; bytes: Uint8Array }[];
  if (paths.length <= PER_FILE_LIMIT) {
    let done = 0;
    const bodies = await mapLimit(paths, CONCURRENCY, async (path) => {
      const bytes = await fetchRawFile(ref.owner, ref.name, commit, path, signal);
      done += 1;
      onProgress({ done, total: paths.length });
      return bytes;
    });
    entries = paths.map((path, index) => ({ name: path, bytes: bodies[index] as Uint8Array }));
  } else {
    onProgress({ done: 0, total: paths.length + 1 });
    const snapshot = await new WorkerRepoSource(apiBaseUrl()).fetchSnapshot(RepoRef.of(ref.owner, ref.name, commit), { signal });
    onProgress({ done: 1, total: paths.length + 1 });
    const files = await new TarGzExtractor().extract(snapshot.archive);
    const byPath = new Map(files.map((file) => [file.path, file.bytes]));
    const chosen = paths.filter((path) => byPath.has(path));
    entries = chosen.map((path) => ({ name: path, bytes: byPath.get(path) as Uint8Array }));
    onProgress({ done: entries.length + 1, total: paths.length + 1 });
  }

  const zipped = await createZip(entries);
  const bytes = entries.reduce((sum, entry) => sum + entry.bytes.length, 0);
  return { blob: new Blob([zipped as BlobPart], { type: 'application/zip' }), fileName, files: entries.length, bytes };
}
