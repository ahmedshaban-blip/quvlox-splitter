import { Module } from '../../components/module.tsx';

export function TickerStrip({ currentPath, written, total, stage, elapsed }: { currentPath: string; written: number; total: number; stage: string; elapsed: string }) {
  return (
    <Module title="" className="ticker four">
      <div style={{ borderLeft: 'none' }}>
        <div className="k">Now packing</div>
        <div className="v">{currentPath || '—'}</div>
      </div>
      <div>
        <div className="k">Part in progress</div>
        <div className="v">{written}<em>of {total || '—'}</em></div>
      </div>
      <div>
        <div className="k">Stage</div>
        <div className="v">{stage}</div>
      </div>
      <div>
        <div className="k">Elapsed</div>
        <div className="v">{elapsed}</div>
      </div>
    </Module>
  );
}
