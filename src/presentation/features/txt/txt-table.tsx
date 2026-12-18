import type { TxtEntry, TxtNaming } from '../../../domain/entities/txt-file.ts';
import { Module } from '../../components/module.tsx';
import { Icon } from '../../components/icon.tsx';
import { bytesLabel } from '../../format/format.ts';

export function TxtTable({ entries, naming, onDownload }: { entries: readonly TxtEntry[]; naming: TxtNaming; onDownload: (entry: TxtEntry) => void }) {
  return (
    <Module title="Txt files" aside={`${entries.length} total · folders kept`}>
      <div className="panel-pad" style={{ paddingBottom: 10 }}>
        <table>
          <colgroup>
            <col />
            <col style={{ width: 108 }} />
            <col style={{ width: 96 }} />
          </colgroup>
          <thead>
            <tr>
              <th>File</th>
              <th className="size">Size</th>
              <th className="act">Download</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.deliveredPath}>
                <td className="path" data-label="File">
                  {entry.deliveredPath}
                </td>
                <td className="num" data-label="Size">
                  {bytesLabel(entry.bytes)}
                </td>
                <td className="act" data-label="Download">
                  <button type="button" className="dl" onClick={() => onDownload(entry)}>
                    <Icon name="download" size={11} /> {naming === 'convert' ? 'txt' : 'file'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="divider" style={{ margin: '10px 0' }} />
        <p className="hint">
          {naming === 'convert'
            ? 'Each .txt is the original file\'s own bytes with .txt added to the name. No header, no separator, nothing rewritten.'
            : 'Each file keeps its own name and extension, with its own bytes untouched. No header, no separator, nothing rewritten.'}
        </p>
      </div>
    </Module>
  );
}
