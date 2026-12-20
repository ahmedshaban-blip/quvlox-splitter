import { useMemo, useState } from 'react';
import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import type { RepoFile } from '../../../domain/entities/repo-file.ts';
import { allDirectories, buildTree, flattenTree } from '../../../domain/services/file-tree.ts';
import { planZip } from '../../../domain/services/zip-selection.ts';
import { filterPaths, selectAll, totalBytes } from '../../../domain/services/download-filter.ts';
import { listFromLink, type LinkListing } from '../../../data/github/folder-zip.ts';
import { zipSelection, type SelectionSize } from '../../../data/github/selection-zip.ts';
import { bytesLabel } from '../../format/format.ts';
import { Icon } from '../../components/icon.tsx';
import { RepoRef } from '../../../domain/values/repo-ref.ts';
import { TreeRow } from '../select/tree-row.tsx';
import { TextureButton } from '../../ui/texture-button.tsx';

function toFiles(listing: LinkListing): RepoFile[] {
  return listing.paths.map((path) => ({ path, bytes: listing.sizes.get(path) ?? 0, kind: 'text' as const, reason: null }));
}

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
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'zipping' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; note?: string }>({ done: 0, total: 0 });

  const files = useMemo(() => (listing ? toFiles(listing) : []), [listing]);
  const plan = useMemo(() => planZip(listing?.paths ?? [], picked), [listing, picked]);
  const selectedFiles = useMemo(() => new Set(plan.paths), [plan]);
  const visible = useMemo(() => {
    const shown = new Set(filterPaths(listing?.paths ?? [], query));
    return files.filter((file) => shown.has(file.path));
  }, [files, query, listing]);
  const tree = useMemo(() => buildTree(visible), [visible]);
  const rows = useMemo(() => flattenTree(tree, new Set(allDirectories(tree))), [tree]);

  const counts = useMemo(() => {
    const map = new Map<string, { on: number; total: number }>();
    const walk = (node: TreeNode): { on: number; total: number } => {
      let on = 0;
      let total = 0;
      for (const child of node.children) {
        const childCount = walk(child);
        on += childCount.on;
        total += childCount.total;
      }
      if (!node.dir) {
        total += 1;
        if (selectedFiles.has(node.path)) on += 1;
      }
      map.set(node.path, { on, total });
      return { on, total };
    };
    for (const node of tree) walk(node);
    return map;
  }, [tree, selectedFiles]);

  const load = async (): Promise<void> => {
    setStatus('loading');
    setMessage(null);
    try {
      const result = await listFromLink(url.trim());
      setListing(result);
      setPicked(new Set(result.folder ? [result.folder] : []));
      setStatus('ready');
    } catch (error) {
      setStatus('error');
      setMessage((error as Error).message);
    }
  };

  const toggle = (node: TreeNode): void => {
    const count = counts.get(node.path);
    const allOn = count !== undefined && count.total > 0 && count.on === count.total;
    const next = new Set(picked);
    if (allOn) next.delete(node.path);
    else next.add(node.path);
    setPicked(next);
  };

  const pickAllVisible = (): void => setPicked(selectAll(picked, visible.map((file) => file.path)));

  const clearAll = (): void => setPicked(new Set());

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
        {message ? <p className="hint" role="status">{message}</p> : null}
      </div>

      {listing ? (
        <>
          <div className="tree-tools">
            <label className="tsearch">
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <circle cx="5" cy="5" r="3.4" stroke="currentColor" strokeWidth="1.2" />
                <path d="M7.6 7.6 10.5 10.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a file or path…"
                aria-label="Filter download paths"
                spellCheck={false}
              />
            </label>
            <button type="button" className="tlink" onClick={pickAllVisible}>All</button>
            <button type="button" className="tlink dim" onClick={clearAll}>None</button>
          </div>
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
          <div className="form-foot">
            <span className="hint">
              {plan.paths.length} ticked · {bytesLabel(pickedBytes)} · zip keeps the repository paths
            </span>
            <TextureButton tone="jade" onClick={() => void download()} disabled={plan.paths.length === 0 || status === 'zipping'}>
              {status === 'zipping'
                ? progress.note ? `Zipping · ${progress.note}` : `Zipping ${progress.done}/${progress.total}`
                : plan.paths.length === 0
                  ? 'Download as zip'
                  : `Download ${plan.paths.length} ${plan.paths.length === 1 ? 'file' : 'files'} as zip`}
            </TextureButton>
          </div>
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
