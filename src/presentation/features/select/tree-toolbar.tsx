import { FILTERS, type FilterId } from '../../../domain/services/selection-filters.ts';

export function TreeToolbar({ filters, query, matches, onFilter, onQuery, onAll, onNone }: {
  filters: readonly FilterId[];
  query: string;
  /** Files the query matches, so the effect is visible without scrolling. */
  matches: number;
  onFilter: (id: FilterId) => void;
  onQuery: (value: string) => void;
  onAll: () => void;
  onNone: () => void;
}) {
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
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Find a file or path&hellip;"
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
    </div>
  );
}
