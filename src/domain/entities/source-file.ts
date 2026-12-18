export interface SourceFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

export interface TextFile {
  readonly path: string;
  readonly text: string;
  readonly body: string;
  readonly bytes: number;
  readonly chars: number;
  readonly lines: number;
  readonly encoding: 'utf-8' | 'latin-1';
  readonly crlf: boolean;
}

export interface Section {
  readonly path: string;
  readonly text: string;
}

export interface SplitItem {
  readonly path: string;
  readonly text: string;
  readonly split: string | null;
}

export interface FileInfo {
  readonly path: string;
  readonly bytes: number;
  readonly chars: number;
  readonly lines: number;
  readonly encoding: 'utf-8' | 'latin-1';
  readonly crlf: boolean;
}
