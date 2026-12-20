import { Button } from '../../components/button.tsx';
import type { RepoSummary } from '../../state/select-state.ts';
import { bytesLabel } from '../../format/format.ts';
import type { FetchMode } from '../../../domain/values/fetch-mode.ts';

export function SelectHeader({ repo, fetchMode, onBack }: { repo: RepoSummary; fetchMode: FetchMode; onBack: () => void }) {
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
        <div className="sub" data-testid="fetch-mode-note">
          {fetchMode === 'text-only'
            ? 'Skip binaries: text files were downloaded, binary files are listed with their tree sizes and were not downloaded.'
            : 'Full fetch: every file was downloaded, so the manifest matches the script exactly.'}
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
