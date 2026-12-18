import { Button } from '../../components/button.tsx';
import type { RepoSummary } from '../../state/split-state.ts';
import { bytesLabel } from '../../format/format.ts';

export function SelectHeader({ repo, onBack }: { repo: RepoSummary; onBack: () => void }) {
  return (
    <div className="res-head">
      <div>
        <div className="corner kicker-dark">
          02 &mdash; Select &middot; repo fetched<span className="branch">{repo.branch}</span>
        </div>
        <h2>Choose what goes into the parts.</h2>
        <div className="sub">
          {repo.textFiles} text files &middot; {bytesLabel(repo.textBytes)} of text &middot; {repo.binaryFiles} binary &middot;{' '}
          {repo.filesScanned} files in the tarball
        </div>
      </div>
      <div className="res-actions">
        <Button variant="ghost" onClick={onBack}>
          Back to input
        </Button>
      </div>
    </div>
  );
}
