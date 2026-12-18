import { approxTokens } from '../../../domain/values/token-estimate.ts';
import { Field } from '../../components/field.tsx';
import { Icon } from '../../components/icon.tsx';

export function BranchChunkFields({ branch, chunkKb, fromLink, note, onBranch, onChunk }: { branch: string; chunkKb: string; fromLink: boolean; note: string | null; onBranch: (value: string) => void; onChunk: (value: string) => void }) {
  const kilobytes = Number(chunkKb.replace(/[^0-9.]/g, ''));
  const estimate = Number.isFinite(kilobytes) && kilobytes > 0 ? approxTokens(Math.round(kilobytes * 1000)) : 0;
  return (
    <div className="row2">
      <Field
        label="Branch"
        hint={
          note ? (
            <span>{note}</span>
          ) : (
            'Leave empty for the default branch.'
          )
        }
      >
        <div className="input">
          <Icon name="branch" size={14} />
          <input value={branch} onChange={(event) => onBranch(event.target.value)} placeholder="main" spellCheck={false} aria-label="Branch" />
          {fromLink ? <span className="chip link-chip">from link</span> : null}
        </div>
      </Field>
      <Field label="Chunk size" hint={estimate > 0 ? `≈ ${estimate.toLocaleString('en-US')} tokens per part.` : 'Characters per part.'}>
        <div className="input">
          <input
            value={chunkKb}
            onChange={(event) => onChunk(event.target.value)}
            inputMode="decimal"
            aria-label="Chunk size in kilobytes"
          />
          <span className="unit">KB</span>
        </div>
      </Field>
    </div>
  );
}
