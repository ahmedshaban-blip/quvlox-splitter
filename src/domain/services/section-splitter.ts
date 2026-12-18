import { cpLength, cpSlice, splitLinesKeepEnds } from './python-compat.ts';

/**
 * Split one section into pieces of at most `limit` characters, on line breaks.
 * A single enormous line (minified file) is hard cut, exactly like the script.
 */
export function chunkSection(section: string, limit: number): string[] {
  const pieces: string[] = [];
  let current: string[] = [];
  let size = 0;

  for (const line of splitLinesKeepEnds(section)) {
    const length = cpLength(line);
    if (size + length > limit && current.length > 0) {
      pieces.push(current.join(''));
      current = [];
      size = 0;
    }
    if (length > limit) {
      for (let offset = 0; offset < length; offset += limit) {
        pieces.push(cpSlice(line, offset, limit));
      }
      current = [];
      size = 0;
      continue;
    }
    current.push(line);
    size += length;
  }

  if (current.length > 0) pieces.push(current.join(''));
  return pieces.length > 0 ? pieces : [''];
}
