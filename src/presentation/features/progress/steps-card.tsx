import type { RunProgress } from '../../../domain/entities/run-progress.ts';
import { timeLabel } from '../../format/format.ts';
import { Module } from '../../components/module.tsx';
import { StepRow, type StepStatus } from './step-row.tsx';

const ORDER: RunProgress['stage'][] = ['fetching', 'extracting', 'filtering', 'splitting', 'verifying', 'manifest', 'done'];

function statusOf(current: RunProgress['stage'], target: RunProgress['stage']): StepStatus {
  const at = ORDER.indexOf(current);
  const mine = ORDER.indexOf(target);
  if (at > mine) return 'done';
  if (at === mine) return 'now';
  return 'queued';
}

export function StepsCard({ progress, elapsedMs, bytesLabel }: { progress: RunProgress; elapsedMs: number; bytesLabel: string }) {
  const splitting = statusOf(progress.stage, 'splitting');
  const manifest = statusOf(progress.stage, 'manifest');
  return (
    <Module title="Steps" aside={`step ${Math.min(3, Math.max(1, ORDER.indexOf(progress.stage) < 3 ? 1 : ORDER.indexOf(progress.stage) < 5 ? 2 : 3))} of 3`}>
      <div className="steps">
        <StepRow
          status={statusOf(progress.stage, 'fetching') === 'now' ? 'now' : 'done'}
          name="Fetch tarball"
          detail="codeload.github.com · one request, no API calls"
          right={bytesLabel}
          timing={timeLabel(elapsedMs)}
        />
        <StepRow
          status={splitting}
          name="Split text files"
          detail={progress.textFiles ? `${progress.textFiles} text files selected` : 'reading the archive'}
          right={progress.partsTotal ? `part ${String(progress.partsWritten ?? 0).padStart(2, '0')} / ${progress.partsTotal}` : 'planning parts'}
          timing={timeLabel(elapsedMs)}
        />
        <StepRow
          status={manifest}
          name="Build manifest"
          detail="runs after the last part is written"
          right={manifest === 'done' ? 'done' : manifest === 'now' ? 'writing' : 'queued'}
          timing={manifest === 'done' ? timeLabel(elapsedMs) : '—'}
        />
      </div>
    </Module>
  );
}
