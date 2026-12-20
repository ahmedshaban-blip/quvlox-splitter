import { bytesLabel, tokensLabel } from '../../format/format.ts';
import type { RunMode, SelectionTotals } from '../../state/select-state.ts';

const SIZES = ['50', '100', '150', '200', '300', '400', '500', '1000'];

export function SelectionCard({ totals, textFiles, chunkKb, mode, onChunk }: {
  totals: SelectionTotals;
  textFiles: number;
  chunkKb: string;
  mode: RunMode;
  onChunk: (value: string) => void;
}) {
  const leftOut = textFiles - totals.files;
  const splitHint = leftOut === 0
    ? 'Everything is ticked, so this is the whole project. Press a filter or clear a folder and this number moves before anything is split.'
    : `${leftOut} files left out on purpose: ${totals.everythingParts} parts if all ${textFiles} went in, ${totals.parts} with your choice.`;
  const txtHint = leftOut === 0
    ? 'Every text file is ticked. One .txt per file, copied byte for byte, in a zip that keeps the folders.'
    : `${leftOut} files left out on purpose. The zip keeps the folders and holds ${totals.files} .txt files.`;

  return (
    <section className="module">
      <div className="module-head">
        <span className="corner">{mode === 'split' ? 'Selection' : 'Selected files'}</span>
        <span className="corner">Live</span>
      </div>
      <div style={{ padding: '16px 20px 4px' }}>
        <div className="corner" style={{ marginBottom: 9 }}>
          {mode === 'split' ? 'Predicted parts' : 'Txt files'}
        </div>
        <div className="big">
          {mode === 'split' ? totals.parts : totals.files}
          <span>{mode === 'split' ? `at ${chunkKb} KB` : `of ${textFiles} files`}</span>
        </div>
        <p className="hint" style={{ marginTop: 9 }}>
          {mode === 'split' ? splitHint : txtHint}
        </p>
      </div>
      <div className="panel-pad" style={{ paddingTop: 4 }}>
        {mode === 'split' ? (
          <div className="crow">
            <span className="l">Files selected</span>
            <span className="v">
              {totals.files} <em>/ {textFiles}</em>
            </span>
          </div>
        ) : null}
        <div className="crow">
          <span className="l">Text size</span>
          <span className="v">{bytesLabel(totals.bytes)}</span>
        </div>
        <div className="crow">
          <span className="l">Approx. tokens</span>
          <span className="v">{tokensLabel(totals.chars).replace('≈ ', '')}</span>
        </div>
        {mode === 'split' ? (
          <div className="crow">
            <span className="l">Part size</span>
            <select
              className="chunk-select"
              value={chunkKb}
              onChange={(event) => onChunk(event.target.value)}
              aria-label="Part size in kilobytes"
            >
              {SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} KB
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>
    </section>
  );
}
