import { useMemo, useState } from 'react';
import { planZip } from '../../../domain/services/zip-selection.ts';
import { totalBytes } from '../../../domain/services/download-filter.ts';
import { bytesLabel } from '../../format/format.ts';
import { useDownloadSelection } from './use-download-selection.ts';
import { listFromLink, type LinkListing } from '../../../data/github/folder-zip.ts';
import { zipSelection, type SelectionSize } from '../../../data/github/selection-zip.ts';
import { Icon } from '../../components/icon.tsx';
import { RepoRef } from '../../../domain/values/repo-ref.ts';
import { TreeRow } from '../select/tree-row.tsx';
import { DownloadToolbar } from './download-toolbar.tsx';
import { DownloadFooter } from './download-footer.tsx';
import { TextureButton } from '../../ui/texture-button.tsx';

function save(blob: Blob, name: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}

/**
 * Download as-is: the original bytes of whatever is ticked, in one zip, with the paths
 * exactly as the repository has them. Separate from the split flow on purpose.
 */
export function DownloadCard() {
  const [url, setUrl] = useState('');
  const [listing, setListing] = useState<LinkListing | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'zipping' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; note?: string }>({ done: 0, total: 0 });
  const selection = useDownloadSelection(listing);
  const { picked, setPicked, query, setQuery, rows, counts, toggle, pickAllVisible, clearAll } = selection;
  const plan = useMemo(() => planZip(listing?.paths ?? [], picked), [listing, picked]);
  const selectedFiles = useMemo(() => new Set(plan.paths), [plan]);

  const load = async (): Promise<void> => {
    setStatus('loading');
    setMessage(null);
    try {
      const result = await listFromLink(url.trim());
      setListing(result);
      // A folder link now lists only that folder, so tick its files outright: the
      // folder row then reads "n of n" instead of contradicting the footer.
      setPicked(new Set(result.paths));
      setStatus('ready');
    } catch (error) {
      setStatus('error');
      setMessage((error as Error).message);
    }
  };

  const listingSize: SelectionSize = {
    tickedBytes: plan.paths.reduce((sum, path) => sum + (listing?.sizes.get(path) ?? 0), 0),
    repoBytes: [...(listing?.sizes.values() ?? [])].reduce((sum, value) => sum + value, 0),
  };

  const download = async (): Promise<void> => {
    if (!listing || plan.paths.length === 0) return;
    setStatus('zipping');
    setMessage(null);
    setProgress({ done: 0, total: plan.paths.length });
    try {
      const ref = RepoRef.of(listing.owner, listing.name, listing.branch);
      const result = await zipSelection(
        ref, listing.commit, plan.paths,
        `${listing.name}${listing.folder ? `-${listing.folder.split('/').pop()}` : ''}.zip`,
        (value) => setProgress(value),
        undefined,
        undefined,
        listingSize,
      );
      save(result.blob, result.fileName);
      setStatus('ready');
      setMessage(`Saved ${result.files} files, ${bytesLabel(result.bytes)} of original bytes.`);
    } catch (error) {
      setStatus('error');
      setMessage((error as Error).message || 'The zip could not be built.');
    }
  };

  const pickedBytes = totalBytes(plan.paths, listing?.sizes ?? new Map<string, number>());

  return (
    <section className="module">
      <div className="module-head">
        <span className="corner">Download as-is</span>
        <span className="corner">Original bytes · no split</span>
      </div>
      <div className="form-body">
        <div className="field">
          <div className="label">Repository or folder link</div>
          <div className="input">
            <Icon name="download" size={12} />
            <input
              aria-label="Download link"
              value={url}
              spellCheck={false}
              placeholder="https://github.com/owner/repo/tree/branch/folder"
              onChange={(event) => setUrl(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') void load(); }}
            />
          </div>
          <div className="hint">A repository, or a folder inside one. Enter loads the tree, then tick what you want.</div>
        </div>
        {message ? <p className="hint" role={status === 'error' ? 'alert' : 'status'}>{message}</p> : null}
      </div>

      {listing ? (
        <>
          <DownloadToolbar query={query} onQuery={setQuery} onAll={pickAllVisible} onNone={clearAll} />
          <div className="tree">
            {rows.map(({ node, depth }) => (
              <TreeRow
                key={node.path}
                node={node}
                depth={depth}
                count={counts.get(node.path)}
                selected={selectedFiles}
                open
                onToggle={toggle}
                onOpen={() => {}}
              />
            ))}
            {rows.length === 0 ? <p className="hint" style={{ padding: '10px 18px' }}>Nothing matches {query.trim()}.</p> : null}
          </div>
          <DownloadFooter
            ticked={plan.paths.length}
            bytes={pickedBytes}
            zipping={status === 'zipping'}
            label={status === 'error' ? 'Failed · tap to retry' : progress.note ? `Zipping · ${progress.note}` : `Zipping ${progress.done}/${progress.total}`}
            disabled={plan.paths.length === 0}
            onDownload={() => void download()}
          />
        </>
      ) : (
        <div className="form-foot">
          <TextureButton tone="quiet" onClick={() => void load()} disabled={status === 'loading' || url.trim() === ''}>
            {status === 'loading' ? 'Loading tree…' : 'Load tree'}
          </TextureButton>
        </div>
      )}
    </section>
  );
}
