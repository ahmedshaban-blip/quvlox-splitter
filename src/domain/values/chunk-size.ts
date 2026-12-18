export const DEFAULT_CHUNK_CHARS = 150_000;
export const MIN_CHUNK_CHARS = 2000;

/** The part budget in characters, the unit his script counts in. */
export class ChunkSize {
  readonly chars: number;

  private constructor(chars: number) {
    this.chars = chars;
  }

  static fromChars(chars: number): ChunkSize {
    if (!Number.isFinite(chars) || !Number.isInteger(chars)) {
      throw new RangeError(`chunk size must be a whole number of characters, got ${String(chars)}`);
    }
    if (chars < MIN_CHUNK_CHARS) {
      throw new RangeError(`chunk size must be at least ${MIN_CHUNK_CHARS} characters`);
    }
    return new ChunkSize(chars);
  }

  static fromKilobytes(kilobytes: number): ChunkSize {
    return ChunkSize.fromChars(Math.round(kilobytes * 1000));
  }

  get kilobytes(): number {
    return this.chars / 1000;
  }
}
