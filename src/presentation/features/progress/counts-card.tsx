import type { RunProgress } from '../../../domain/entities/run-progress.ts';
import { Module } from '../../components/module.tsx';

export function CountsCard({ progress }: { progress: RunProgress }) {
  return (
    <Module title="Counts" aside="live">
      <div className="panel-pad">
        <div className="crow"><span className="l">Files scanned</span><span className="v">{progress.filesScanned ?? '—'}</span></div>
        <div className="crow"><span className="l">Text files</span><span className="v">{progress.textFiles ?? '—'}</span></div>
        <div className="crow"><span className="l">Binary skipped</span><span className="v">{progress.binarySkipped ?? '—'}</span></div>
        <div className="crow"><span className="l">Parts written</span><span className="v">{progress.partsWritten ?? 0}<em>of {progress.partsTotal ?? '—'}</em></span></div>
        <div className="crow"><span className="l">Stage</span><span className="v" style={{ fontSize: 11 }}>{progress.stage}</span></div>
      </div>
    </Module>
  );
}
