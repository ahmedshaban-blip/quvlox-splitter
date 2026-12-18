import type { PartRecord, VerifyStats } from '../entities/records.ts';
import { buildSection, normalise } from './section-format.ts';
import { sha256Hex } from './hashing.ts';
import { cpLength, cpSlice } from './python-compat.ts';

export interface VerifyInput {
  readonly records: readonly PartRecord[];
  readonly expectedPaths: readonly string[];
  readonly readPart: (name: string) => string | undefined;
  readonly sourceText: (path: string) => string | undefined;
  readonly label: string;
}

async function tileParts(input: VerifyInput, problems: string[]): Promise<number> {
  const byPart = new Map<number, PartRecord[]>();
  for (const record of input.records) {
    const list = byPart.get(record.part) ?? [];
    list.push(record);
    byPart.set(record.part, list);
  }
  let tiled = 0;
  for (const partNo of [...byPart.keys()].sort((a, b) => a - b)) {
    const recs = (byPart.get(partNo) ?? []).sort((a, b) => a.offset - b.offset);
    const name = (recs[0] as PartRecord).part_file;
    const text = input.readPart(name);
    if (text === undefined) {
      problems.push(`part file missing: ${name}`);
      continue;
    }
    let cursor = (recs[0] as PartRecord).offset;
    for (const rec of recs) {
      if (rec.offset < cursor) problems.push(`part ${partNo}: section ${rec.path} overlaps the previous one`);
      else if (rec.offset > cursor) {
        problems.push(`part ${partNo}: ${rec.offset - cursor} chars of unassigned text before ${rec.path}`);
      }
      const piece = cpSlice(text, rec.offset, rec.length);
      if (cpLength(piece) !== rec.length) problems.push(`part ${partNo}: short slice for ${rec.path}`);
      else if ((await sha256Hex(piece)) !== rec.sha256) {
        problems.push(`part ${partNo}: content changed on disk for ${rec.path}`);
      }
      cursor = rec.offset + rec.length;
      tiled += rec.length;
    }
    if (cursor !== cpLength(text)) problems.push(`part ${partNo}: ${cpLength(text) - cursor} chars after the last section`);
  }
  return tiled;
}

export async function verifySet(input: VerifyInput): Promise<VerifyStats> {
  const problems: string[] = [];
  const charsTiled = await tileParts(input, problems);

  const found = new Map<string, PartRecord[]>();
  for (const record of input.records) {
    const list = found.get(record.path) ?? [];
    list.push(record);
    found.set(record.path, list);
  }
  const expected = new Set(input.expectedPaths);
  for (const path of [...expected].sort().filter((p) => !found.has(p))) problems.push(`missing from parts: ${path}`);
  for (const path of [...found.keys()].sort().filter((p) => !expected.has(p))) problems.push(`unexpected file in parts: ${path}`);
  for (const [path, recs] of found) {
    if (recs.length > 1 && recs[0]?.split === null) problems.push(`file appears in more than one part: ${path}`);
  }

  let charsExpected = 0;
  let rebuilt = 0;
  for (const path of [...found.keys()].sort()) {
    const recs = (found.get(path) ?? []).sort((a, b) => a.part - b.part || a.offset - b.offset);
    const joined = recs
      .map((rec) => cpSlice(input.readPart(rec.part_file) ?? '', rec.offset, rec.length))
      .join('');
    const text = input.sourceText(path);
    if (text === undefined) {
      problems.push(`source file vanished: ${path}`);
      continue;
    }
    const section = buildSection(path, normalise(text));
    charsExpected += cpLength(section);
    if (joined !== section) problems.push(`rejoined content does not match source: ${path}`);
    else rebuilt += 1;
  }

  return {
    label: input.label,
    files_in_parts: found.size,
    expected_files: input.expectedPaths.length,
    sections: input.records.length,
    parts: new Set(input.records.map((record) => record.part)).size,
    chars_tiled: charsTiled,
    chars_expected: charsExpected,
    files_rejoined: rebuilt,
    problems,
  };
}
