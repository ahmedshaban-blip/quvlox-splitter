import type { RunOutput } from '../../../domain/entities/run-output.ts';
import { bytesLabel, tokensLabel } from '../../format/format.ts';
import { FormatStrip } from './format-strip.tsx';
import { ManifestCard } from './manifest-card.tsx';
import { PartsTable } from './parts-table.tsx';
import { ResultsHeader } from './results-header.tsx';
import { RunCard } from './run-card.tsx';

export function ResultsScreen({ result, zipBytes, manifestHash, chunkLabel, source, branch, onDownloadAll, onDownloadPart, onClear }: {
  result: RunOutput;
  zipBytes: number;
  manifestHash: string;
  chunkLabel: string;
  source: string;
  branch: string;
  onDownloadAll: () => void;
  onDownloadPart: (file: string) => void;
  onClear: () => void;
}) {
  const splitFiles = new Set(result.records.filter((record) => record.split).map((record) => record.path)).size;
  return (
    <>
      <ResultsHeader
        parts={result.parts.length}
        files={result.fileInfo.length}
        sub={`${bytesLabel(result.bytes)} of text packed · ${tokensLabel(result.chars)} tokens · ${splitFiles} files split`}
        zipLabel={bytesLabel(zipBytes)}
        onDownloadAll={onDownloadAll}
      />
      <div className="grid2">
        <div className="col">
          <PartsTable parts={result.parts} records={result.records} onDownload={onDownloadPart} />
          <FormatStrip />
        </div>
        <div className="col">
          <ManifestCard result={result} manifestHash={manifestHash} />
          <RunCard
            source={source}
            branch={branch}
            chunkLabel={chunkLabel}
            bytes={bytesLabel(result.bytes)}
            onClear={onClear}
          />
        </div>
      </div>
    </>
  );
}
