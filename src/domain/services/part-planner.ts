import type { Section, SplitItem } from '../entities/source-file.ts';
import { cpLength } from './python-compat.ts';
import { chunkSection } from './section-splitter.ts';

export type PlannedPart = readonly SplitItem[];

function totalChars(items: readonly SplitItem[]): number {
  return items.reduce((sum, item) => sum + cpLength(item.text), 0);
}

/**
 * Group sections into parts without ever cutting a file, unless that one file
 * is bigger than the chunk: then it gets parts of its own, cut on line breaks,
 * and is labelled with its split position.
 */
export function planParts(sections: readonly Section[], chunk: number): PlannedPart[] {
  const parts: PlannedPart[] = [];
  let current: SplitItem[] = [];

  const flush = (): void => {
    if (current.length > 0) {
      parts.push(current);
      current = [];
    }
  };

  for (const section of sections) {
    const length = cpLength(section.text);
    if (length > chunk) {
      flush();
      const pieces = chunkSection(section.text, Math.max(1000, chunk));
      const total = pieces.length;
      pieces.forEach((piece, index) => {
        parts.push([{ path: section.path, text: piece, split: `${index + 1}/${total}` }]);
      });
      continue;
    }
    if (current.length > 0 && totalChars(current) + length > chunk) flush();
    current.push({ path: section.path, text: section.text, split: null });
  }

  flush();
  return parts;
}
