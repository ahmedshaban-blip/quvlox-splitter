import type { PartSummary } from '../../../domain/entities/records.ts';
import { bytesLabel } from '../../format/format.ts';
import { SpotlightRow } from '../../ui/spotlight-row.tsx';

export function PartRow({ part, firstPath, width, onDownload }: { part: PartSummary; firstPath: string; width: number; onDownload: () => void }) {
  return (
    <SpotlightRow>
      <td className="part" data-label="Part">p{String(part.part).padStart(2, '0')}</td>
      <td className="files" data-label="Files">{part.files} files</td>
      <td className="path" data-label="First file" title={firstPath}>{firstPath}</td>
      <td className="num" data-label="Size">
        <span className="sizebar">
          <span className="track"><u style={{ width: `${Math.max(4, width)}%` }} /></span>
          <b>{bytesLabel(part.bytes)}</b>
        </span>
      </td>
      <td className="num" data-label="Approx. tokens">≈ {part.tokens.toLocaleString('en-US')}</td>
      <td className="act" data-label="Download">
        <button type="button" className="dl" onClick={onDownload}>txt ↓</button>
      </td>
    </SpotlightRow>
  );
}
