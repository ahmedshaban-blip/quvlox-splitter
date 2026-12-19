import { downloadBytes, downloadText } from './presentation/services/download.ts';
import { FootBar } from './presentation/layout/foot-bar.tsx';
import { TopBar } from './presentation/layout/top-bar.tsx';
import { InputScreen } from './presentation/features/input/input-screen.tsx';
import { ProgressScreen } from './presentation/features/progress/progress-screen.tsx';
import { ResultsScreen } from './presentation/features/results/results-screen.tsx';
import { SelectScreen } from './presentation/features/select/select-screen.tsx';
import { TxtResultsScreen } from './presentation/features/txt/txt-results-screen.tsx';
import { useSplit } from './presentation/state/use-split.ts';
import { useTheme } from './presentation/theme/use-theme.ts';

export function App() {
  const { state, cubit } = useSplit();
  const { theme, setTheme } = useTheme();
  const form = state.form;
  const chunkLabel = `${form.chunkKb} KB`;
  const slug = form.repoUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const fileSlug = slug.replace(/[/]/g, '-');

  const meta = state.status === 'idle' ? 'Runs in your browser' : `${slug}${form.branch ? ` · ${form.branch}` : ''}`;
  const footer =
    state.status === 'selecting'
      ? 'Nothing stored · ticking boxes makes no extra request'
      : state.status === 'running'
        ? 'Nothing uploaded · closing the tab cancels the run'
        : state.status === 'done'
          ? 'Verified in the browser · no file stored'
          : 'Free · no account · no file stored';

  return (
    <div className="shell">
      <TopBar theme={theme} onTheme={setTheme} meta={meta} />
      <main className="canvas">
        {state.status === 'idle' || state.status === 'failed' ? (
          <InputScreen
            form={form}
            error={state.error}
            onChange={(patch) => cubit.updateForm(patch)}
            onSubmit={() => void cubit.start()}
          />
        ) : null}
        {state.status === 'selecting' ? (
          <SelectScreen
            state={state}
            onFilter={(id) => cubit.toggleFilter(id)}
            onNode={(node) => cubit.toggleNode(node)}
            onAll={() => cubit.selectAll()}
            onNone={() => cubit.selectNone()}
            onSelectPaths={(paths, value) => cubit.selectPaths(paths, value)}
            onChunk={(value) => cubit.setChunk(value)}
            onMode={(mode) => cubit.setMode(mode)}
            onNaming={(naming) => cubit.setNaming(naming)}
            onBack={() => cubit.back()}
            onRun={() => void cubit.run()}
            onMerged={() => void cubit.downloadMerged()}
            onDownloadFile={(path) => cubit.downloadFile(path)}
          />
        ) : null}
        {state.status === 'running' ? (
          <ProgressScreen
            progress={state.progress}
            log={state.log}
            elapsedMs={state.elapsedMs}
            chunkLabel={chunkLabel}
            onCancel={() => cubit.cancel()}
          />
        ) : null}
        {state.status === 'done' && state.mode === 'split' ? (
          <ResultsScreen
            result={state.result}
            zipBytes={state.zip.length}
            manifestHash={state.manifestHash}
            chunkLabel={chunkLabel}
            source={slug.replace(/^github\.com\//, '')}
            branch={form.branch || 'default branch'}
            onDownloadAll={() => downloadBytes(`${fileSlug}-parts.zip`, state.zip, 'application/zip')}
            onDownloadPart={(file) => downloadText(file, state.result.files.get(file) ?? '')}
            onClear={() => cubit.again()}
          />
        ) : null}
        {state.status === 'done' && state.mode === 'zip' ? (
          <TxtResultsScreen
            txt={state.txt}
            zipBytes={state.zip.length}
            manifestHash={state.manifestHash}
            source={slug.replace(/^github\.com\//, '')}
            branch={form.branch || 'default branch'}
            elapsedMs={state.elapsedMs}
            onDownloadAll={() => downloadBytes(`${fileSlug}-txt-files.zip`, state.zip, 'application/zip')}
            onDownloadFile={(entry) => {
              const bytes = state.txt.contents.get(entry.deliveredPath);
              const type = state.txt.naming === 'convert' ? 'text/plain;charset=utf-8' : 'application/octet-stream';
              if (bytes) downloadBytes(entry.deliveredPath, bytes, type);
            }}
            onClear={() => cubit.again()}
          />
        ) : null}
      </main>
      <FootBar right={footer} />
    </div>
  );
}
