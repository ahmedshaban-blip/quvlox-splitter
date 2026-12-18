import type { CSSProperties } from 'react';
import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import type { NodeCount } from '../../../domain/services/selection-view.ts';
import { bytesLabel } from '../../format/format.ts';
import { Icon } from '../../components/icon.tsx';

function tagFor(node: TreeNode): string {
  if (!node.file || node.file.kind === 'text') return '';
  return node.file.kind === 'binary' ? 'binary' : 'skipped';
}

export function TreeRow({ node, depth, count, selected, open, onToggle, onOpen, onDownload }: {
  node: TreeNode;
  depth: number;
  count: NodeCount | undefined;
  selected: ReadonlySet<string>;
  open: boolean;
  onToggle: (node: TreeNode) => void;
  onOpen: (path: string) => void;
  onDownload?: (path: string) => void;
}) {
  const on = node.dir ? (count?.on ?? 0) : node.file && selected.has(node.file.path) ? 1 : 0;
  const total = node.dir ? (count?.total ?? 0) : node.file && node.file.kind === 'text' ? 1 : 0;
  const state = on === 0 ? 'off' : on === total ? 'on' : 'mid';
  const tag = tagFor(node);
  const boxClass = `cb${state === 'on' ? ' on' : state === 'mid' ? ' mid' : ''}`;
  const canDownload = Boolean(onDownload) && !node.dir && node.file?.kind === 'text';

  return (
    <div className={`tr${node.dir ? ' folder' : ''}${state === 'off' ? ' off' : ''}`} style={{ '--d': depth } as CSSProperties}>
      {node.dir ? (
        <button
          type="button"
          className={`chev${open ? ' open' : ''}`}
          onClick={() => onOpen(node.path)}
          aria-label={`${open ? 'Collapse' : 'Expand'} ${node.name}`}
          aria-expanded={open}
        >
          <svg viewBox="0 0 8 8" aria-hidden="true">
            <path d="M2 1.2 5.6 4 2 6.8" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <span className="chev" />
      )}
      <button
        type="button"
        className={boxClass}
        role="checkbox"
        aria-checked={state === 'mid' ? 'mixed' : state === 'on'}
        aria-label={node.path}
        disabled={total === 0}
        onClick={() => onToggle(node)}
      />
      <span className="nm">{node.name}</span>
      {node.dir && total > 0 ? (
        <span className="ct">
          {on} of {total}
        </span>
      ) : null}
      {tag ? (
        <span className="tag" title={node.file?.reason ?? ''}>
          {tag}
        </span>
      ) : null}
      {canDownload ? (
        <button
          type="button"
          className="row-dl"
          onClick={() => onDownload?.(node.path)}
          title={`Download ${node.path}.txt`}
          aria-label={`Download ${node.path} as txt`}
        >
          <Icon name="download" size={11} />
        </button>
      ) : null}
      <span className="sz">{bytesLabel(node.bytes)}</span>
    </div>
  );
}
