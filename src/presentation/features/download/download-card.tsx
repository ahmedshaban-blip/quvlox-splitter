import { useMemo, useState } from 'react';
import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import type { RepoFile } from '../../../domain/entities/repo-file.ts';
import { allDirectories, buildTree, flattenTree } from '../../../domain/services/file-tree.ts';
import { planZip } from '../../../domain/services/zip-selection.ts';
import { listFromLink, type LinkListing } from '../../../data/github/folder-zip.ts';
import { zipFromTarball } from '../../../data/github/tarball-zip.ts';
import { RepoRef } from '../../../domain/values/repo-ref.ts';
import { Icon } from '../../components/icon.tsx';
import { TreeRow } from '../select/tree-row.tsx';
import { TextureButton } from '../../ui/texture-button.tsx';

function toFiles(listing: LinkListing): RepoFile[] {
  return listing.paths.map((path) => ({ path, bytes: 0, kind: 'text' as const, reason: null }));
}

function save(blob: Blob, name: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

/**
 * Download as-is: the original bytes of whatever is ticked, in one zip, with the paths
 * exactly as the repository has them. Separate from the split flow on purpose - nothing
 * here is packed, converted or manifested.
 */
export function DownloadCard() {
  const [url, setUrl] = useState('');
  const [listing, setListing] = useState<LinkListing | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'zipping' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const files = useMemo(() => (listing ? toFiles(listing) : []), [listing]);
  const tree = useMemo(() => buildTree(files), [files]);
  const plan = useMemo(() => planZip(listing?.paths ?? [], picked), [listing, picked]);
  const selectedFiles = useMemo(() => new Set(plan.paths), [plan]);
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
    else next.add(node.dir ? node.path : node.path);
    setPicked(next);
  };

  const download = async (): Promise<void> => {
    if (!listing || plan.paths.length === 0) return;
    setStatus('zipping');
    setMessage(null);
    try {
      const result = await zipFromTarball(
        RepoRef.of(listing.owner, listing.name, listing.branch),
        plan.paths,
        `${listing.name}${listing.folder ? `-${listing.folder.split('/').pop()}` : ''}.zip`,
        (value) => setProgress(value),
      );
      save(result.blob, result.fileName);
      setStatus('ready');
      setMessage(`Saved ${result.files} files, ${(result.bytes / 1024).toFixed(0)} KB of original bytes.`);
    } catch (error) {
      setStatus('error');
      setMessage((error as Error).message);
    }
  };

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
          </div>
          <div className="form-foot">
            <span className="hint">{plan.paths.length} ticked · zip keeps the repository paths</span>
            <TextureButton tone="jade" onClick={() => void download()} disabled={plan.paths.length === 0 || status === 'zipping'}>
              {status === 'zipping' ? `Zipping ${progress.done}/${progress.total}` : `Download ${plan.paths.length} files as zip`}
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
