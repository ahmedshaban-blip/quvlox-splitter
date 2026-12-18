import { Field } from '../../components/field.tsx';
import { Icon } from '../../components/icon.tsx';

export function RepoUrlField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const looksPublic = /github\.com\/[^/]+\/[^/]+/i.test(value);
  return (
    <Field label="Repository URL">
      <div className="input">
        <Icon name="code" size={15} />
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://github.com/owner/repo"
          spellCheck={false}
          autoComplete="off"
          aria-label="Repository URL"
        />
        {looksPublic ? <span className="chip"><Icon name="check" size={9} /> Public</span> : null}
      </div>
    </Field>
  );
}
