import { bytesLabel } from '../../format/format.ts';
import type { RepoSummary, RunMode, SelectionTotals } from '../../state/select-state.ts';

export function ChoiceCard({ totals, repo, mode }: { totals: SelectionTotals; repo: RepoSummary; mode: RunMode }) {
  const leftOut = repo.textFiles - totals.files;
  const leftOutBytes = repo.textBytes - totals.bytes;
  const quiet = leftOut === 0;

  return (
    <section className="module">
      <div className="module-head">
        <span className="corner">Manifest</span>
        <span className="corner">Written at the end</span>
      </div>
      <div className="panel-pad">
        <div className="crow">
          <span className="l">{mode === 'split' ? 'Files packed' : mode === 'merged' ? 'Files in the txt' : 'Files in the zip'}</span>
          <span className="v">{totals.files}</span>
        </div>
        <div className="crow">
          <span className="l">Excluded by you</span>
          <span className="v">
            {leftOut} <em>files &middot; {bytesLabel(Math.max(0, leftOutBytes))}</em>
          </span>
        </div>
        {mode === 'split' ? (
          <div className="crow">
            <span className="l">Files split</span>
            <span className="v">{totals.splitFiles}</span>
          </div>
        ) : null}
        <p className="hint">
          {mode === 'merged'
            ? `Each download starts with a manifest of exactly the ${totals.files} files in it, their sizes, their sha256 and the time, so two downloads from one run cannot be confused.`
            : quiet
              ? 'Nothing is left out, so the manifest records 0 files excluded and the output stays identical to the script.'
              : `The manifest states that ${leftOut} files (${bytesLabel(Math.max(0, leftOutBytes))}) were left out, so a model reading the output knows the project is larger than what it saw.`}
        </p>
      </div>
    </section>
  );
}
