import { Module } from '../../components/module.tsx';
import { ENABLE_PRIVATE_REPOS } from '../../config/flags.ts';
import { Icon } from '../../components/icon.tsx';
import type { FormState } from '../../state/split-state.ts';
import { BranchChunkFields } from './branch-chunk-fields.tsx';
import { FetchModeField } from './fetch-mode-field.tsx';
import { FilterFields } from './filter-fields.tsx';
import { FormFooter } from './form-footer.tsx';
import { RepoUrlField } from './repo-url-field.tsx';
import { TokenField } from './token-field.tsx';
import { AnimatedGroup, GroupItem } from '../../ui/animated-group.tsx';

export function RepoForm({ form, error, running, onChange, onSubmit }: { form: FormState; error: string | null; running: boolean; onChange: (patch: Partial<FormState>) => void; onSubmit: () => void }) {
  return (
    <Module title="Repository" aside="public or private">
      <AnimatedGroup className="form-body" preset="blur-slide">
        <GroupItem><RepoUrlField value={form.repoUrl} onChange={(repoUrl) => onChange({ repoUrl })} /></GroupItem>
        <GroupItem>
          <BranchChunkFields
            branch={form.branch}
            fromLink={form.branchSource === 'link'}
            note={form.branchNote}
            chunkKb={form.chunkKb}
            onBranch={(branch) => onChange({ branch })}
            onChunk={(chunkKb) => onChange({ chunkKb })}
          />
        </GroupItem>
        <GroupItem>
          <FetchModeField mode={form.fetchMode} onChange={(fetchMode) => onChange({ fetchMode })} />
        </GroupItem>
        <GroupItem>
          <FilterFields
            include={form.include}
            exclude={form.exclude}
            onInclude={(include) => onChange({ include })}
            onExclude={(exclude) => onChange({ exclude })}
          />
        </GroupItem>
        {ENABLE_PRIVATE_REPOS ? (
          <GroupItem>
            <TokenField
              token={form.token}
              open={form.showToken}
              onToken={(token) => onChange({ token })}
              onToggle={() => onChange({ showToken: !form.showToken })}
            />
          </GroupItem>
        ) : null}
        {error ? (
          <div className="error-line" role="alert">
            <Icon name="warning" size={13} />
            <span>{error}</span>
          </div>
        ) : null}
      </AnimatedGroup>
      <FormFooter running={running} onSubmit={onSubmit} />
    </Module>
  );
}
