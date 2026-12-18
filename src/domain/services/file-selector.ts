import type { SourceFile } from '../entities/source-file.ts';
import type { SplitOptions } from '../entities/split-options.ts';
import { hasBinaryExtension, isBinaryContent, underSkippedDirectory } from './binary-detection.ts';
import { matchesAny } from './fnmatch.ts';
import { humanSize } from './human-size.ts';
import { extensionOf } from './section-format.ts';

export interface Selection {
  readonly included: readonly string[];
  readonly binary: readonly { readonly path: string; readonly bytes: number }[];
  readonly skipped: readonly { readonly path: string; readonly reason: string }[];
}

function extensionSet(extensions: readonly string[]): Set<string> {
  return new Set(
    extensions
      .map((value) => value.trim())
      .filter((value) => value !== '')
      .map((value) => (value.startsWith('.') ? value.toLowerCase() : `.${value.toLowerCase()}`)),
  );
}

/** Decide, per file, whether it goes in, and why not when it does not. */
export function selectFiles(entries: readonly SourceFile[], options: SplitOptions): Selection {
  const extensions = extensionSet(options.extensions);
  const included: string[] = [];
  const binary: { path: string; bytes: number }[] = [];
  const skipped: { path: string; reason: string }[] = [];

  for (const entry of entries) {
    const rel = entry.path;
    if (underSkippedDirectory(rel)) {
      skipped.push({ path: rel, reason: 'inside a skipped directory' });
      continue;
    }
    if (extensions.size > 0 && !extensions.has(`.${extensionOf(rel)}`)) {
      skipped.push({ path: rel, reason: 'extension filter' });
      continue;
    }
    if (options.include.length > 0 && !matchesAny(rel, options.include)) {
      skipped.push({ path: rel, reason: 'not matched by --include' });
      continue;
    }
    if (options.exclude.length > 0 && matchesAny(rel, options.exclude)) {
      skipped.push({ path: rel, reason: 'matched --exclude' });
      continue;
    }
    if (options.maxFileBytes > 0 && entry.bytes.length > options.maxFileBytes) {
      skipped.push({
        path: rel,
        reason: `larger than --max-file-bytes (${humanSize(entry.bytes.length)})`,
      });
      continue;
    }
    if (hasBinaryExtension(rel) || isBinaryContent(entry.bytes)) {
      binary.push({ path: rel, bytes: entry.bytes.length });
      continue;
    }
    included.push(rel);
  }

  included.sort(comparePaths);
  binary.sort((a, b) => comparePaths(a.path, b.path) || a.bytes - b.bytes);
  return { included, binary, skipped };
}

function comparePaths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
