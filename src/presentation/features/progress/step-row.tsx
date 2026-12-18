import { Icon } from '../../components/icon.tsx';

export type StepStatus = 'done' | 'now' | 'queued';

export function StepRow({ status, name, detail, right, timing }: { status: StepStatus; name: string; detail: string; right: string; timing: string }) {
  return (
    <div className="step">
      <span className={`dot ${status === 'done' ? 'done' : status === 'now' ? 'now' : ''}`.trim()}>
        {status === 'done' ? <Icon name="check" size={10} /> : status === 'now' ? <Icon name="play" size={9} /> : null}
      </span>
      <div>
        <div className="name" style={status === 'queued' ? { color: 'var(--text-secondary)' } : undefined}>{name}</div>
        <div className="sub">{detail}</div>
      </div>
      <div className="right">
        <b style={status === 'queued' ? { color: 'var(--text-secondary)' } : undefined}>{right}</b>
        {timing}
      </div>
    </div>
  );
}
