import type { RunOutput } from '../../../domain/entities/run-output.ts';
import { bytesLabel } from '../../format/format.ts';
import { Icon } from '../../components/icon.tsx';
import { Module } from '../../components/module.tsx';

export function ManifestCard({ result, manifestHash }: { result: RunOutput; manifestHash: string }) {
  const ok = result.verification.ok;
  const splitFiles = new Set(result.records.filter((record) => record.split).map((record) => record.path));
  const largest = [...result.fileInfo].sort((a, b) => b.bytes - a.bytes)[0];
  const problems = result.verification.sets.flatMap((set) => set.problems);
  return (
    <Module title="Manifest" aside="manifest.json">
      <div className="panel-pad">
        <div className={`presence${ok ? '' : ' failed'}`}>
          <Icon name={ok ? 'check' : 'warning'} size={14} />
          <span className="txt">{ok ? 'Every file accounted for' : 'Verification failed'}</span>
          <span className="n">{result.included.length} / {result.included.length}</span>
        </div>
        <div className="crow"><span className="l">Files in manifest</span><span className="v">{result.fileInfo.length}</span></div>
        <div className="crow"><span className="l">Parts</span><span className="v">{result.parts.length}</span></div>
        <div className="crow"><span className="l">Files split across parts</span><span className="v">{splitFiles.size}</span></div>
        <div className="crow"><span className="l">Largest single file</span><span className="v">{largest ? bytesLabel(largest.bytes) : '—'}</span></div>
        <div style={{ padding: '0 0 10px', borderBottom: '1px solid var(--border-subtle)' }}>
          <span className="hash row" style={{ display: 'block' }}>{largest?.path ?? ''}</span>
        </div>
        <div className="divider" />
        <div className="corner" style={{ marginBottom: 7 }}>Manifest sha256</div>
        <div className="hash">{manifestHash.slice(0, 12)}…{manifestHash.slice(-6)}</div>
        {problems.length > 0 ? (
          <div className="problems">
            {problems.slice(0, 4).map((problem) => <div key={problem}>- {problem}</div>)}
          </div>
        ) : null}
      </div>
    </Module>
  );
}
