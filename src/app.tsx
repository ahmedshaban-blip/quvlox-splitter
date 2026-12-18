import { downloadBytes, downloadText } from './presentation/services/download.ts';
import { FootBar } from './presentation/layout/foot-bar.tsx';
import { TopBar } from './presentation/layout/top-bar.tsx';
import { InputScreen } from './presentation/features/input/input-screen.tsx';
import { ProgressScreen } from './presentation/features/progress/progress-screen.tsx';
import { ResultsScreen } from './presentation/features/results/results-screen.tsx';
import { useSplit } from './presentation/state/use-split.ts';
import { useTheme } from './presentation/theme/use-theme.ts';

export function App() {
  const { state, cubit } = useSplit();
  const { theme, setTheme } = useTheme();
  const form = state.form;
  const chunkLabel = `${form.chunkKb} KB`;
  const slug = form.repoUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');

  const meta = state.status === 'idle' ? 'Runs in your browser' : `${slug}${form.branch ? ` · ${form.branch}` : ''}`;
  const footer =
    state.status === 'running'
      ? 'Nothing uploaded · closing the tab cancels the run'
      : state.status === 'done'
        ? 'Verified in the browser · no file stored'
        : 'Free · no account · no file stored';

  return (
    <div className="shell">
      <TopBar theme={theme} onTheme={setTheme} meta={meta} />
      <main className="canvas">
        {state.status === 'idle' ? (
          <InputScreen form={form} error={state.error} onChange={(patch) => cubit.updateForm(patch)} onSubmit={() => void cubit.start()} />
        ) : null}
        {state.status === 'failed' ? (
          <InputScreen form={form} error={state.error} onChange={(patch) => cubit.updateForm(patch)} onSubmit={() => void cubit.start()} />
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
        {state.status === 'done' ? (
          <ResultsScreen
            result={state.result}
            zipBytes={state.zip.length}
            manifestHash={state.manifestHash}
            chunkLabel={chunkLabel}
            source={slug.replace(/^github\.com\//, '')}
            branch={form.branch || 'default branch'}
            onDownloadAll={() => downloadBytes(`${slug.replace(/[/]/g, '-')}-parts.zip`, state.zip, 'application/zip')}
            onDownloadPart={(file) => downloadText(file, state.result.files.get(file) ?? '')}
            onClear={() => cubit.reset()}
          />
        ) : null}
      </main>
      <FootBar right={footer} />
    </div>
  );
}
