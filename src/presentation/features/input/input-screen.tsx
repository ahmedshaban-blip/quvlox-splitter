import type { FormState } from '../../state/form-state.ts';
import { Icon } from '../../components/icon.tsx';
import { GuaranteesCard } from './guarantees-card.tsx';
import { Hero } from './hero.tsx';
import { OutputFormatCard } from './output-format-card.tsx';
import { DownloadCard } from '../download/download-card.tsx';
import { RepoForm } from './repo-form.tsx';

export function InputScreen({ form, error, onChange, onSubmit }: { form: FormState; error: string | null; onChange: (patch: Partial<FormState>) => void; onSubmit: () => void }) {
  return (
    <>
      <Hero />
      <div className="grid2">
        <div className="col">
          <RepoForm form={form} error={error} running={false} onChange={onChange} onSubmit={onSubmit} />
          <DownloadCard token={form.token} />
          <p className="caption">
            <Icon name="shield" size={11} />
            Nothing is stored. Splitting runs in your browser; the download path reads the files straight from GitHub.
          </p>
        </div>
        <div className="col">
          <OutputFormatCard />
          <GuaranteesCard />
        </div>
      </div>
    </>
  );
}
