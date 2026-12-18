import type { ReactNode } from 'react';

export function Module({ title, aside, children, className = '' }: { title: string; aside?: string; children: ReactNode; className?: string }) {
  const hasHead = title !== '' || Boolean(aside);
  return (
    <section className={`module ${className}`.trim()}>
      {hasHead ? (
        <div className="module-head">
          <span className="corner">{title}</span>
          {aside ? <span className="corner">{aside}</span> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
