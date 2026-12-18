import type { RunProgress } from '../../../domain/entities/run-progress.ts';
import { Button } from '../../components/button.tsx';
import { clockLabel, timeLabel } from '../../format/format.ts';
import type { LogLine } from '../../state/split-state.ts';
import { CountsCard } from './counts-card.tsx';
import { LogCard } from './log-card.tsx';
import { PartsChart } from './parts-chart.tsx';
import { StepsCard } from './steps-card.tsx';
import { TickerStrip } from './ticker-strip.tsx';

export function ProgressScreen({ progress, log, elapsedMs, chunkLabel, onCancel }: { progress: RunProgress; log: readonly LogLine[]; elapsedMs: number; chunkLabel: string; onCancel: () => void }) {
  const written = progress.partsWritten ?? 0;
  const total = progress.partsTotal ?? 0;
  const headline = total > 0 ? `Splitting part ${String(Math.min(written + 1, total)).padStart(2, '0')} of ${total}.` : 'Reading the repository.';
  return (
    <>
      <div className="res-head">
        <div>
          <div className="corner kicker-dark">02 — Run · in progress</div>
          <h2>{headline}</h2>
          <div className="sub">
            {progress.textFiles ?? 0} text files · {timeLabel(elapsedMs)} elapsed · chunk {chunkLabel}
          </div>
        </div>
        <div className="res-actions">
          <Button variant="danger" onClick={onCancel}>Cancel run</Button>
        </div>
      </div>

      <div className="grid2">
        <div className="col">
          <StepsCard progress={progress} elapsedMs={elapsedMs} bytesLabel={progress.stage === 'fetching' ? 'fetching' : 'done'} />
          <PartsChart written={written} total={total} chunkLabel={chunkLabel} />
        </div>
        <div className="col">
          <CountsCard progress={progress} />
          <LogCard log={log} />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <TickerStrip
            currentPath={progress.currentPath ?? ''}
            written={written}
            total={total}
            stage={progress.stage}
            elapsed={clockLabel(elapsedMs)}
          />
        </div>
      </div>
    </>
  );
}
