import type { TxtNaming } from '../../../domain/entities/txt-file.ts';
import type { RunMode } from '../../state/select-state.ts';

const MODES: readonly { id: RunMode; label: string; hint: string }[] = [
  { id: 'split', label: 'Split into parts', hint: 'numbered .txt parts under the size limit' },
  { id: 'zip', label: 'One file each', hint: 'a zip that keeps the folders' },
  { id: 'merged', label: 'One merged txt', hint: 'every selected file in a single .txt' },
];

export function OutputBar({ mode, naming, onMode, onNaming }: {
  mode: RunMode;
  naming: TxtNaming;
  onMode: (mode: RunMode) => void;
  onNaming: (naming: TxtNaming) => void;
}) {
  return (
    <div className="output-bar">
      <span className="corner">Output</span>
      <div className="toggle mode-switch" role="group" aria-label="Output">
        {MODES.map((spec) => (
          <button key={spec.id} type="button" aria-pressed={mode === spec.id} onClick={() => onMode(spec.id)}>
            {spec.label}
          </button>
        ))}
      </div>
      <span className="output-hint">{MODES.find((spec) => spec.id === mode)?.hint}</span>
      {mode === 'zip' ? (
        <div className="naming-inline" role="group" aria-label="File names">
          <label className="radio">
            <input type="radio" name="txt-naming" checked={naming === 'convert'} onChange={() => onNaming('convert')} />
            Convert to .txt
          </label>
          <label className="radio">
            <input type="radio" name="txt-naming" checked={naming === 'keep'} onChange={() => onNaming('keep')} />
            Keep original extension
          </label>
        </div>
      ) : null}
    </div>
  );
}
