import { useMemo, useState } from 'react';
import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import { allDirectories, buildTree, flattenTree } from '../../../domain/services/file-tree.ts';
import type { FilterId } from '../../../domain/services/selection-filters.ts';
import { Icon } from '../../components/icon.tsx';
import type { SelectState } from '../../state/split-state.ts';
import { SelectFooter } from './select-footer.tsx';
import { TreeRow } from './tree-row.tsx';
import { TreeToolbar } from './tree-toolbar.tsx';

export function TreeCard({ state, onFilter, onNode, onAll, onNone, onRun, onMerged, onDownloadFile }: {
  state: SelectState;
  onFilter: (id: FilterId) => void;
  onNode: (node: TreeNode) => void;
  onAll: () => void;
  onNone: () => void;
  onRun: () => void;
  onMerged: () => void;
  onDownloadFile: (path: string) => void;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(allDirectories(state.tree)));
  const [query, setQuery] = useState('');
  const trimmed = query.trim().toLowerCase();

  const tree = useMemo(
    () => (trimmed === '' ? state.tree : buildTree(state.files.filter((file) => file.path.toLowerCase().includes(trimmed)))),
    [trimmed, state.files, state.tree],
  );
  const expanded = trimmed === '' ? open : new Set(allDirectories(tree));
  const rows = useMemo(() => flattenTree(tree, expanded), [tree, expanded]);

  const toggleOpen = (path: string): void => {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  return (
    <section className="module">
      <div className="module-head">
        <span className="corner">Project tree</span>
        <span className="corner">
          {state.totals.files} of {state.repo.textFiles} selected
        </span>
      </div>

      <TreeToolbar
        filters={state.selection.filters}
        query={query}
        onFilter={onFilter}
        onQuery={setQuery}
        onAll={onAll}
        onNone={onNone}
      />

      <div className="tree">
        {rows.map(({ node, depth }) => (
          <TreeRow
            key={node.path}
            node={node}
            depth={depth}
            count={state.view.counts.get(node.path)}
            selected={state.view.selected}
            open={expanded.has(node.path)}
            onToggle={onNode}
            onOpen={toggleOpen}
            onDownload={state.mode === 'zip' ? onDownloadFile : undefined}
          />
        ))}
        {rows.length === 0 ? <p className="hint" style={{ padding: '10px 10px 12px' }}>No path matches {query.trim()}.</p> : null}
      </div>

      <div className="tree-note">
        <Icon name="shield" size={11} />
        <span>
          A folder box takes or clears everything inside it. Binary files ({state.repo.binaryFiles}) and files your
          include/exclude patterns dropped are listed so you can see them, but they never enter a part.
        </span>
      </div>

      <SelectFooter totals={state.totals} textFiles={state.repo.textFiles} mode={state.mode} onRun={onRun} onMerged={onMerged} />
    </section>
  );
}
