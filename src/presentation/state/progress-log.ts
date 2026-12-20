import type { RunProgress } from '../../domain/entities/run-progress.ts';

export function stamp(): string {
  return new Date().toLocaleTimeString('en-GB', { hour12: false });
}

/** One log line per progress event, in the words the progress screen shows. */
export function describe(progress: RunProgress): string {
  switch (progress.stage) {
    case 'fetching': return `fetching ${progress.message ?? 'tarball'}`;
    case 'extracting': return 'expanding archive';
    case 'filtering': return `${progress.filesScanned ?? 0} files · ${progress.textFiles ?? 0} text · ${progress.binarySkipped ?? 0} binary`;
    case 'splitting': return 'packing parts';
    case 'verifying': return `verifying ${progress.partsWritten ?? 0} parts`;
    case 'manifest': return 'writing manifest';
    default: return 'done';
  }
}
