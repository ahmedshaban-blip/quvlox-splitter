import type { TreeNode } from '../../../domain/entities/file-tree.ts';
import type { TxtNaming } from '../../../domain/entities/txt-file.ts';
import type { FilterId } from '../../../domain/services/selection-filters.ts';
import { Icon } from '../../components/icon.tsx';
import type { RunMode, SelectScreenState } from '../../state/select-state.ts';
import { ChoiceCard } from './choice-card.tsx';
import { OutputBar } from './output-bar.tsx';
import { PartsPreviewCard } from './parts-preview-card.tsx';
import { SelectHeader } from './select-header.tsx';
import { SelectionCard } from './selection-card.tsx';
import { TreeCard } from './tree-card.tsx';

export function SelectScreen({ state, onFilter, onNode, onAll, onNone, onSelectPaths, onChunk, onMode, onNaming, onBack, onRun, onMerged, onDownloadFile }: {
  state: SelectScreenState;
  onFilter: (id: FilterId) => void;
  onNode: (node: TreeNode) => void;
  onAll: () => void;
  onNone: () => void;
  onSelectPaths: (paths: readonly string[], value: boolean) => void;
  onChunk: (value: string) => void;
  onMode: (mode: RunMode) => void;
  onNaming: (naming: TxtNaming) => void;
  onBack: () => void;
  onRun: () => void;
  onMerged: () => void;
  onDownloadFile: (path: string) => void;
}) {
  return (
    <>
      <SelectHeader repo={state.repo} fetchMode={state.form.fetchMode} onBack={onBack} />

      <OutputBar mode={state.mode} naming={state.naming} onMode={onMode} onNaming={onNaming} />

      {state.error ? (
        <div className="error-line" role="alert">
          <Icon name="warning" size={12} />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="grid2">
        <div className="col">
          <TreeCard
            key={state.repo.commit}
            state={state}
            onFilter={onFilter}
            onNode={onNode}
            onAll={onAll}
            onNone={onNone}
            onSelectPaths={onSelectPaths}
            onRun={onRun}
            onMerged={onMerged}
            onDownloadFile={onDownloadFile}
          />
          <p className="caption">
            <Icon name="shield" size={11} />
            {state.form.fetchMode === 'text-only'
              ? 'The tree comes from the GitHub listing, and only text files were downloaded. Nothing is stored, and ticking boxes makes no extra request to GitHub.'
              : 'The tree comes from the tarball already fetched for this run. Nothing is stored, and ticking boxes makes no extra request to GitHub.'}
          </p>
        </div>
        <div className="col">
          <SelectionCard totals={state.totals} textFiles={state.repo.textFiles} chunkKb={state.form.chunkKb} mode={state.mode} onChunk={onChunk} />
          {state.mode === 'split' ? <PartsPreviewCard totals={state.totals} /> : null}
          <ChoiceCard totals={state.totals} repo={state.repo} mode={state.mode} />
        </div>
      </div>
    </>
  );
}
