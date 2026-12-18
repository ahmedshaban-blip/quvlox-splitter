import { Module } from '../../components/module.tsx';

export function PartsChart({ written, total, chunkLabel }: { written: number; total: number; chunkLabel: string }) {
  const planned = total > 0;
  const bars = Array.from({ length: total }, (_, index) => index < written);
  return (
    <Module title="Parts as they fill" aside={`chunk limit ${chunkLabel}`}>
      <div className="chart">
        <div className="chart-top">
          <div className="big">
            {written} <span>of {planned ? total : '—'} parts written</span>
          </div>
          <div className="corner">{planned ? `${Math.round((written / total) * 100)}%` : 'planning'}</div>
        </div>
        {planned ? (
          <>
            <div className="bars" style={{ height: 128 }}>
              {bars.map((full, index) => (
                <div className={full ? 'bar full' : 'bar'} style={{ ['--h' as string]: '100%' }} key={index}>
                  <i />
                </div>
              ))}
            </div>
            <div className="bar-labels">
              {bars.map((_, index) => (
                <span key={index}>{index === 0 || (index + 1) % 5 === 0 ? `p${String(index + 1).padStart(2, '0')}` : ''}</span>
              ))}
            </div>
          </>
        ) : (
          <p className="hint" style={{ padding: '28px 0' }}>Reading the archive and planning the parts. Counts appear as soon as the first file is packed.</p>
        )}
        <div className="legend">
          <span><i className="sw" />written · {written}</span>
          <span><i className="sw2" />queued · {planned ? Math.max(0, total - written) : '—'}</span>
          <span className="tail">same size budget for every part</span>
        </div>
      </div>
    </Module>
  );
}
