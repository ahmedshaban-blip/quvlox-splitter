import { Button } from '../../components/button.tsx';
import { bytesLabel } from '../../format/format.ts';
import type { RunMode, SelectionTotals } from '../../state/select-state.ts';

export function SelectFooter({ totals, textFiles, mode, onRun, onMerged }: {
  totals: SelectionTotals;
  textFiles: number;
  mode: RunMode;
  onRun: () => void;
  onMerged: () => void;
}) {
  const count = totals.files;
  const label = mode === 'merged'
    ? `Download merged txt (${count} ${count === 1 ? 'file' : 'files'})`
    : mode === 'split'
      ? `Split ${count} ${count === 1 ? 'file' : 'files'}`
      : `Make ${count} ${count === 1 ? 'file' : 'files'}`;
  return (
    <div className="sel-foot">
      <div className="live">
        <b>{totals.files}</b>
        <span>of</span>
        <span className="n">{textFiles}</span>
        <span>files selected</span>
        <span className="sep">&middot;</span>
        <span className="n">{bytesLabel(totals.bytes)}</span>
        <span>of text</span>
        {mode === 'split' ? (
          <>
            <span className="sep">&middot;</span>
            <span className="n">&asymp;{totals.parts}</span>
            <span>parts</span>
          </>
        ) : null}
      </div>
      <Button onClick={mode === 'merged' ? onMerged : onRun} disabled={count === 0}>
        {label}
      </Button>
    </div>
  );
}
