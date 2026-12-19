import { useEffect, useRef } from 'react';
import { FILTERS, type FilterId } from '../../../domain/services/selection-filters.ts';

const MAX_ROWS = 6;
const ROW_HEIGHT = 18;

export function TreeToolbar({ filters, query, matches, bulk, canSelect, onFilter, onQuery, onAll, onNone, onSelectMatches, onDeselectMatches }: {
  filters: readonly FilterId[];
  query: string;
  /** Files the query matches, so the effect is visible without scrolling. */
  matches: number;
  /** More than one name in the box. */
  bulk: boolean;
  canSelect: boolean;
  onFilter: (id: FilterId) => void;
  onQuery: (value: string) => void;
  onAll: () => void;
  onNone: () => void;
  onSelectMatches: () => void;
  onDeselectMatches: () => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, MAX_ROWS * ROW_HEIGHT + 8)}px`;
  }, [query]);

  return (
    <div className="tree-tools">
      {FILTERS.map((spec) => (
        <button
          key={spec.id}
          type="button"
          className="fbtn"
          aria-pressed={filters.includes(spec.id)}
          onClick={() => onFilter(spec.id)}
        >
          {spec.label}
        </button>
      ))}
      <label className="tsearch">
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <circle cx="5" cy="5" r="3.4" stroke="currentColor" strokeWidth="1.2" />
          <path d="M7.6 7.6 10.5 10.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        <textarea
          ref={box}
          rows={1}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Find files: paste one name per line&hellip;"
          aria-label="Filter paths"
          spellCheck={false}
        />
        {query.trim() === '' ? null : (
          <span className="tcount" aria-live="polite">
            {matches} {matches === 1 ? 'match' : 'matches'}
          </span>
        )}
      </label>
      <button type="button" className="tlink" onClick={onAll}>
        All
      </button>
      <button type="button" className="tlink dim" onClick={onNone}>
        None
      </button>
      {bulk && canSelect ? (
        <>
          <button type="button" className="tlink pick" onClick={onSelectMatches}>
            Select all matches ({matches})
          </button>
          <button type="button" className="tlink dim" onClick={onDeselectMatches}>
            Deselect matches
          </button>
        </>
      ) : null}
    </div>
  );
}
