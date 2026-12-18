import type { ArchiveExtractor } from '../../domain/ports/archive-extractor.ts';
import type { SourceFile } from '../../domain/entities/source-file.ts';
import { gunzip } from './gunzip.ts';
import { readTar, type TarEntry } from './tar-reader.ts';

function stripRoot(path: string): string | null {
  const slash = path.indexOf('/');
  if (slash === -1) return null;
  const rest = path.slice(slash + 1);
  return rest === '' ? null : rest;
}

function resolveSymlinks(entries: readonly TarEntry[]): SourceFile[] {
  const files = new Map<string, Uint8Array>();
  for (const entry of entries) {
    if (entry.kind === 'file') files.set(entry.path, entry.bytes);
  }
  for (const entry of entries) {
    if (entry.kind !== 'symlink' || !entry.linkTarget) continue;
    const base = entry.path.slice(0, entry.path.lastIndexOf('/') + 1);
    const target = entry.linkTarget.startsWith('/')
      ? entry.linkTarget.slice(1)
      : base + entry.linkTarget;
    const resolved = target.split('/').reduce<string[]>((parts, part) => {
      if (part === '..') parts.pop();
      else if (part !== '.' && part !== '') parts.push(part);
      return parts;
    }, []).join('/');
    const bytes = files.get(resolved);
    if (bytes) files.set(entry.path, bytes);
  }
  return [...files.entries()].map(([path, bytes]) => ({ path, bytes }));
}

/** GitHub tarballs wrap everything in one folder; unwrap it and keep regular files. */
export class TarGzExtractor implements ArchiveExtractor {
  async extract(archive: Uint8Array): Promise<readonly SourceFile[]> {
    const tar = await gunzip(archive);
    const entries = readTar(tar)
      .map((entry) => ({ ...entry, path: stripRoot(entry.path) }))
      .filter((entry): entry is TarEntry => entry.path !== null);
    return resolveSymlinks(entries);
  }
}
