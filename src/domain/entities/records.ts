export interface PartRecord {
  readonly path: string;
  readonly split: string | null;
  readonly offset: number;
  readonly length: number;
  readonly sha256: string;
  readonly part: number;
  readonly part_file: string;
  readonly set: string;
}

export interface PartSummary {
  readonly part: number;
  readonly file: string;
  readonly bytes: number;
  readonly files: number;
  readonly tokens: number;
}

export interface VerifyStats {
  readonly label: string;
  readonly files_in_parts: number;
  readonly expected_files: number;
  readonly sections: number;
  readonly parts: number;
  readonly chars_tiled: number;
  readonly chars_expected: number;
  readonly files_rejoined: number;
  readonly problems: string[];
}

export interface Verification {
  readonly ok: boolean;
  readonly checked_against_source: boolean;
  readonly sets: readonly VerifyStats[];
}
