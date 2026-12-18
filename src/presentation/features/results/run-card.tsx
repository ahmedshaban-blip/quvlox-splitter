import { Button } from '../../components/button.tsx';
import { Module } from '../../components/module.tsx';

export function RunCard({ source, branch, chunkLabel, bytes, onClear }: { source: string; branch: string; chunkLabel: string; bytes: string; onClear: () => void }) {
  return (
    <Module title="This run">
      <div className="panel-pad" style={{ paddingBottom: 14 }}>
        <div className="crow"><span className="l">Source</span><span className="v" style={{ fontSize: 11 }} title={`${source} · ${branch}`}>{source} · {branch}</span></div>
        <div className="crow"><span className="l">Chunk size</span><span className="v" style={{ fontSize: 11 }}>{chunkLabel}</span></div>
        <div className="crow" style={{ borderBottom: 'none' }}><span className="l">Text packed</span><span className="v">{bytes}</span></div>
        <div className="divider" />
        <Button variant="danger" onClick={onClear} style={{ width: '100%' }}>Pick files again</Button>
      </div>
    </Module>
  );
}
