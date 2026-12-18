import { Field } from '../../components/field.tsx';

export function FilterFields({ include, exclude, onInclude, onExclude }: { include: string; exclude: string; onInclude: (value: string) => void; onExclude: (value: string) => void }) {
  return (
    <div className="row2">
      <Field label="Include" hint="Glob patterns, comma separated. Empty includes everything.">
        <div className="input">
          <input value={include} onChange={(event) => onInclude(event.target.value)} placeholder="lib/**, *.md" spellCheck={false} aria-label="Include patterns" />
        </div>
      </Field>
      <Field label="Exclude" hint="Wins over include.">
        <div className="input">
          <input value={exclude} onChange={(event) => onExclude(event.target.value)} placeholder="*.lock, *.g.dart" spellCheck={false} aria-label="Exclude patterns" />
        </div>
      </Field>
    </div>
  );
}
