import type { CSSProperties } from 'react';
import type { SelectionTotals } from '../../state/select-state.ts';

function label(index: number, total: number): string {
  if (total <= 24) return `p${String(index + 1).padStart(2, '0')}`;
  if (index === 0) return 'p01';
  if (index === total - 1) return `p${String(total).padStart(2, '0')}`;
  return '';
}

export function PartsPreviewCard({ totals }: { totals: SelectionTotals }) {
  const sizes = totals.sizes;
  const max = sizes.reduce((best, size) => (size > best ? size : best), 1);
  const largestKb = Math.round(max / 100) / 10;

  return (
    <section className="module">
      <div className="module-head">
        <span className="corner">Parts preview</span>
        <span className="corner">In order</span>
      </div>
      <div className="preview">
        {sizes.length === 0 ? (
          <p className="hint" style={{ margin: '4px 0 10px' }}>
            Nothing is selected, so there are no parts to show.
          </p>
        ) : (
          <>
            <div className={`bars${sizes.length > 24 ? ' dense' : ''}`}>
              {sizes.map((size, index) => (
                <div key={index} className={size >= max ? 'bar full' : 'bar'}>
                  <i style={{ '--h': `${Math.max(6, Math.round((size / max) * 100))}%` } as CSSProperties} />
                </div>
              ))}
            </div>
            <div className="plabels">
              {sizes.map((_, index) => (
                <span key={index}>{label(index, sizes.length)}</span>
              ))}
            </div>
            <p className="hint">
              Largest part {largestKb} KB. p01 starts at the first path in alphabetical order.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
