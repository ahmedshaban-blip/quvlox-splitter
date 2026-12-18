import type { PartSummary } from '../../../domain/entities/records.ts';
import { bytesLabel } from '../../format/format.ts';

export function PartRow({ part, firstPath, width, onDownload }: { part: PartSummary; firstPath: string; width: number; onDownload: () => void }) {
  return (
    <tr>
      <td className="part">p{String(part.part).padStart(2, '0')}</td>
      <td className="files">{part.files} files</td>
      <td className="path" title={firstPath}>{firstPath}</td>
      <td className="num">
        <span className="sizebar">
          <span className="track"><u style={{ width: `${Math.max(4, width)}%` }} /></span>
          <b>{bytesLabel(part.bytes)}</b>
        </span>
      </td>
      <td className="num">≈ {part.tokens.toLocaleString('en-US')}</td>
      <td className="act">
        <button type="button" className="dl" onClick={onDownload}>txt ↓</button>
      </td>
    </tr>
  );
}
