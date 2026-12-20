import { useMemo, useState } from 'react';
import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import { allDirectories, flattenTree } from '../../../domain/services/file-tree.ts';
import type { FilterId } from '../../../domain/services/selection-filters.ts';
import { Icon } from '../../components/icon.tsx';
import type { SelectScreenState } from '../../state/select-state.ts';
import { AnimatePresence } from 'motion/react';
import { CollapseItem } from '../../ui/animated-collapse.tsx';
import { BulkSearchReport } from './bulk-search-report.tsx';
import { SelectFooter } from './select-footer.tsx';
import { TreeRow } from './tree-row.tsx';
import { TreeToolbar } from './tree-toolbar.tsx';
import { buildTreeView } from './tree-view-model.ts';

export function TreeCard({ state, onFilter, onNode, onAll, onNone, onSelectPaths, onRun, onMerged, onDownloadFile }: {
  state: SelectScreenState;
  onFilter: (id: FilterId) => void;
  onNode: (node: TreeNode) => void;
  onAll: () => void;
  onNone: () => void;
  onSelectPaths: (paths: readonly string[], value: boolean) => void;
  onRun: () => void;
  onMerged: () => void;
  onDownloadFile: (path: string) => void;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(allDirectories(state.tree)));
  const [query, setQuery] = useState('');
  const view = useMemo(() => buildTreeView(state.files, query), [query, state.files]);
  const tree = view.searching ? view.tree : state.tree;
  const expanded = useMemo(() => (view.searching ? new Set(allDirectories(tree)) : open), [view.searching, tree, open]);
  const rows = useMemo(() => flattenTree(tree, expanded), [tree, expanded]);
  const matchPaths = useMemo(
    () => view.matched.filter((file) => file.kind === 'text').map((file) => file.path),
    [view.matched],
  );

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
        matches={view.matched.length}
        bulk={view.bulk}
        canSelect={matchPaths.length > 0}
        onFilter={onFilter}
        onQuery={setQuery}
        onAll={onAll}
        onNone={onNone}
        onSelectMatches={() => onSelectPaths(matchPaths, true)}
        onDeselectMatches={() => onSelectPaths(matchPaths, false)}
      />

      {view.report ? (
        <BulkSearchReport
          namesMatched={view.report.perQuery.length}
          filesMatched={view.report.matched.length}
          total={view.queries.length}
          notFound={view.report.notFound}
          ambiguous={view.report.ambiguous}
        />
      ) : null}

      <div className="tree">
        <AnimatePresence initial={false}>
          {rows.map(({ node, depth }) => (
            <CollapseItem key={node.path}>
              <TreeRow
                node={node}
                depth={depth}
                count={state.view.counts.get(node.path)}
                selected={state.view.selected}
                open={expanded.has(node.path)}
                onToggle={onNode}
                onOpen={toggleOpen}
                onDownload={state.mode === 'zip' ? onDownloadFile : undefined}
              />
            </CollapseItem>
          ))}
        </AnimatePresence>
        {rows.length === 0 ? (
          <p className="hint" style={{ padding: '10px 10px 12px' }}>
            Nothing matches {query.trim()}. Clear the box to see the whole tree again.
          </p>
        ) : null}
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
