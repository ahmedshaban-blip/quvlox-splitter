import type { PartRecord, PartSummary } from '../../../domain/entities/records.ts';
import { Module } from '../../components/module.tsx';
import { PartRow } from './part-row.tsx';

export function PartsTable({ parts, records, onDownload }: { parts: readonly PartSummary[]; records: readonly PartRecord[]; onDownload: (file: string) => void }) {
  const max = Math.max(...parts.map((part) => part.bytes), 1);
  const firstByPart = new Map<number, string>();
  for (const record of records) {
    if (record.set !== 'full parts') continue;
    if (!firstByPart.has(record.part)) firstByPart.set(record.part, record.path);
  }
  return (
    <Module title="Part files" aside={`in order · ${parts.length} total`}>
      <div className="panel-pad" style={{ paddingBottom: 10 }}>
        <table>
          <colgroup>
            <col style={{ width: 52 }} /><col style={{ width: 88 }} /><col /><col style={{ width: 200 }} /><col style={{ width: 132 }} /><col style={{ width: 92 }} />
          </colgroup>
          <thead>
            <tr>
              <th>Part</th><th>Files</th><th>First file in part</th><th className="size">Size</th><th className="tok">Approx. tokens</th><th className="act">Download</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((part) => (
              <PartRow
                key={part.file}
                part={part}
                firstPath={firstByPart.get(part.part) ?? ''}
                width={Math.round((part.bytes / max) * 100)}
                onDownload={() => onDownload(part.file)}
              />
            ))}
          </tbody>
        </table>
        <div className="divider" style={{ margin: '10px 0' }} />
        <p className="hint">Each part is a plain .txt file. p01 starts at the first path in alphabetical order.</p>
      </div>
    </Module>
  );
}
