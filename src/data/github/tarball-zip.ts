import type { RepoRef } from '../../domain/values/repo-ref.ts';
import { TarGzExtractor } from '../archive/tar-extractor.ts';
import { createZip } from '../zip/zip-writer.ts';
import { apiBaseUrl } from '../../presentation/config/api.ts';
import { WorkerRepoSource } from './worker-repo-source.ts';
import type { ZipProgress, ZipResult } from './folder-zip.ts';

/**
 * Download as-is, the fast way: one tarball through the Worker (measured at about a
 * second for a 12 MB repository) instead of one request per file, then the ticked paths
 * are taken out of it byte for byte. Works for private repositories too, because the
 * token rides on the same request.
 */
export async function zipFromTarball(
  ref: RepoRef,
  paths: readonly string[],
  fileName: string,
  onProgress: (progress: ZipProgress) => void = () => {},
  token?: string,
  signal?: AbortSignal,
): Promise<ZipResult> {
  onProgress({ done: 0, total: paths.length + 1 });
  const source = new WorkerRepoSource(apiBaseUrl());
  const snapshot = await source.fetchSnapshot(ref, { token, signal });
  onProgress({ done: 1, total: paths.length + 1 });
  const files = await new TarGzExtractor().extract(snapshot.archive);
  const byPath = new Map(files.map((file) => [file.path, file.bytes]));
  const chosen = paths.filter((path) => byPath.has(path));
  const entries = chosen.map((path) => ({ name: path, bytes: byPath.get(path) as Uint8Array }));
  onProgress({ done: entries.length + 1, total: paths.length + 1 });
  const zipped = await createZip(entries);
  const bytes = entries.reduce((sum, entry) => sum + entry.bytes.length, 0);
  return { blob: new Blob([zipped as BlobPart], { type: 'application/zip' }), fileName, files: entries.length, bytes };
}
