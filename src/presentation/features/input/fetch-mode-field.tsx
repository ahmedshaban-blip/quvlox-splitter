import type { FetchMode } from '../../../domain/values/fetch-mode.ts';

const MODES: { id: FetchMode; title: string; does: string; output: string }[] = [
  {
    id: 'full',
    title: 'Full fetch',
    does: 'Downloads every file in the repository, images and fonts included.',
    output: 'The manifest keeps the full binary count and sizes, so the output matches repo_splitter.py byte for byte. Cost: the whole repository crosses the wire, which on flutter_sharez is 8.0 MB.',
  },
  {
    id: 'text-only',
    title: 'Skip binaries',
    does: 'Downloads text files only, one request each, and reads the binary list from the GitHub tree.',
    output: 'The manifest still lists every binary file with its size, but says they were not downloaded, so the output is not a full copy. On flutter_sharez that is 0.73 MB instead of 8.0 MB.',
  },
];

/** Two fetch modes, each with the consequence written out under it, never in a tooltip. */
export function FetchModeField({ mode, onChange }: { mode: FetchMode; onChange: (mode: FetchMode) => void }) {
  return (
    <div className="field">
      <div className="label">What to download</div>
      <div className="fetchmodes" role="radiogroup" aria-label="What to download">
        {MODES.map((option) => (
          <label key={option.id} className="fetchmode" data-on={mode === option.id}>
            <input
              type="radio"
              name="fetch-mode"
              value={option.id}
              checked={mode === option.id}
              onChange={() => onChange(option.id)}
            />
            <span className="fetchmode-title">{option.title}</span>
            <span className="fetchmode-does">{option.does}</span>
            <span className="fetchmode-output">{option.output}</span>
          </label>
        ))}
      </div>
      <div className="hint">Both modes pack the same text files. The difference is what is downloaded and what the manifest says about the binaries.</div>
    </div>
  );
}
