import type { FormState } from '../../state/split-state.ts';
import { Icon } from '../../components/icon.tsx';
import { GuaranteesCard } from './guarantees-card.tsx';
import { Hero } from './hero.tsx';
import { OutputFormatCard } from './output-format-card.tsx';
import { RepoForm } from './repo-form.tsx';

export function InputScreen({ form, error, onChange, onSubmit }: { form: FormState; error: string | null; onChange: (patch: Partial<FormState>) => void; onSubmit: () => void }) {
  return (
    <>
      <Hero />
      <div className="grid2">
        <div className="col">
          <RepoForm form={form} error={error} running={false} onChange={onChange} onSubmit={onSubmit} />
          <p className="caption">
            <Icon name="shield" size={11} />
            Nothing is stored. The Worker streams the tarball to your browser and the split runs locally.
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
