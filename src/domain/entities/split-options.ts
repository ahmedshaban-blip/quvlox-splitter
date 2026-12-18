import { ChunkSize, DEFAULT_CHUNK_CHARS } from '../values/chunk-size.ts';

export interface SplitOptions {
  readonly chunk: ChunkSize;
  readonly include: readonly string[];
  readonly exclude: readonly string[];
  readonly extensions: readonly string[];
  readonly maxFileBytes: number;
  readonly libPrefix: string;
}

export function defaultSplitOptions(): SplitOptions {
  return {
    chunk: ChunkSize.fromChars(DEFAULT_CHUNK_CHARS),
    include: [],
    exclude: [],
    extensions: [],
    maxFileBytes: 0,
    libPrefix: '',
  };
}
