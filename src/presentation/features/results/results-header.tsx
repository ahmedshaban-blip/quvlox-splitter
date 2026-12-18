import { Button } from '../../components/button.tsx';
import { Icon } from '../../components/icon.tsx';

export function ResultsHeader({ parts, files, sub, zipLabel, onDownloadAll }: { parts: number; files: number; sub: string; zipLabel: string; onDownloadAll: () => void }) {
  return (
    <div className="res-head">
      <div>
        <div className="corner kicker-dark">04 — Results · finished</div>
        <h2>{parts} parts, {files} files.</h2>
        <div className="sub">{sub}</div>
      </div>
      <div className="res-actions">
        <span className="corner">zip · {zipLabel}</span>
        <Button onClick={onDownloadAll}>
          <Icon name="download" size={14} />
          Download all
        </Button>
      </div>
    </div>
  );
}
