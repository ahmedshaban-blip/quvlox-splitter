import type { SourceFile } from '../entities/source-file.ts';

export interface ArchiveExtractor {
  extract(archive: Uint8Array): Promise<readonly SourceFile[]>;
}
