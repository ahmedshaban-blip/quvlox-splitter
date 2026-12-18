import type { PartRecord, PartSummary } from '../entities/records.ts';
import type { RunMeta } from '../entities/run-meta.ts';
import { approxTokens } from '../values/token-estimate.ts';
import { sha256Hex, utf8Length } from './hashing.ts';
import { partChars, partHeader } from './part-header.ts';
import type { PlannedPart } from './part-planner.ts';
import { cpLength } from './python-compat.ts';

export interface WrittenParts {
  readonly records: readonly PartRecord[];
  readonly summaries: readonly PartSummary[];
  readonly files: ReadonlyMap<string, string>;
}

function partName(prefix: string, index: number, total: number): string {
  return `${prefix}-part-${String(index).padStart(2, '0')}-of-${String(total).padStart(2, '0')}.txt`;
}

/** Write part files in memory and return per-section records with exact offsets. */
export interface WriteProgress {
  (part: number, total: number, path: string): void;
}

export async function writeParts(
  parts: readonly PlannedPart[],
  prefix: string,
  meta: RunMeta,
  set: string,
  onPart?: WriteProgress,
): Promise<WrittenParts> {
  const total = parts.length;
  const records: PartRecord[] = [];
  const summaries: PartSummary[] = [];
  const files = new Map<string, string>();

  for (let index = 1; index <= total; index += 1) {
    const items = parts[index - 1] as PlannedPart;
    const header = partHeader(index, total, meta, items);
    const name = partName(prefix, index, total);
    let cursor = cpLength(header);
    const chunks: string[] = [header];

    for (const item of items) {
      records.push({
        path: item.path,
        split: item.split,
        offset: cursor,
        length: cpLength(item.text),
        sha256: await sha256Hex(item.text),
        part: index,
        part_file: name,
        set,
      });
      chunks.push(item.text);
      cursor += cpLength(item.text);
      onPart?.(index, total, item.path);
    }

    const text = chunks.join('');
    files.set(name, text);
    summaries.push({
      part: index,
      file: name,
      bytes: utf8Length(text),
      files: new Set(items.map((item) => item.path)).size,
      tokens: approxTokens(partChars(items)),
    });
  }

  return { records, summaries, files };
}
