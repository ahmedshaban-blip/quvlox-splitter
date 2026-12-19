import { useState } from 'react';

function NameList({ label, names }: { label: string; names: readonly string[] }) {
  if (names.length === 0) return null;
  return (
    <div className="bulk-group">
      <span className="bulk-label">{label}</span>
      <span className="bulk-names">{names.join(' · ')}</span>
    </div>
  );
}

/** "Matched 18 of 20", with the names that missed or hit more than one file. */
export function BulkSearchReport({ namesMatched, filesMatched, total, notFound, ambiguous }: {
  namesMatched: number;
  filesMatched: number;
  total: number;
  notFound: readonly string[];
  ambiguous: readonly { query: string; paths: readonly string[] }[];
}) {
  const [open, setOpen] = useState(false);
  const problems = notFound.length + ambiguous.length;
  return (
    <div className="bulk-report" aria-live="polite">
      <div className="bulk-head">
        <span className="bulk-count">
          Matched {namesMatched} of {total} name{total === 1 ? '' : 's'} · {filesMatched} file
          {filesMatched === 1 ? '' : 's'}
        </span>
        {problems > 0 ? (
          <button type="button" className="tlink" onClick={() => setOpen((current) => !current)} aria-expanded={open}>
            {open ? 'Hide details' : `${problems} to check`}
          </button>
        ) : null}
      </div>
      {open && problems > 0 ? (
        <div className="bulk-details">
          <NameList label={`Not found (${notFound.length})`} names={notFound} />
          <NameList
            label={`More than one file (${ambiguous.length})`}
            names={ambiguous.map((entry) => `${entry.query} (${entry.paths.length})`)}
          />
        </div>
      ) : null}
    </div>
  );
}
