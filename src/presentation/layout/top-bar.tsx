import { Icon } from '../components/icon.tsx';
import type { Theme } from '../theme/use-theme.ts';

export function TopBar({ theme, onTheme, meta }: { theme: Theme; onTheme: (theme: Theme) => void; meta: string }) {
  return (
    <header className="topbar">
      <div className="brand">
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
          <rect x="0.75" y="0.75" width="24.5" height="24.5" rx="5" fill="var(--primary)" />
          <path d="M6 20.5 20.5 6" stroke="var(--on-primary)" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M13.6 5.5h6.9v6.9" stroke="var(--on-primary)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
        </svg>
        <span className="brand-name">QUVLOX</span>
        <span className="brand-div" />
        <span className="brand-sub">Splitter</span>
      </div>
      <div className="top-right">
        <span className="meta">{meta}</span>
        <div className="toggle" role="group" aria-label="Colour theme">
          <button type="button" aria-pressed={theme === 'light'} onClick={() => onTheme('light')}>Light</button>
          <button type="button" aria-pressed={theme === 'dark'} onClick={() => onTheme('dark')}>Dark</button>
        </div>
      </div>
    </header>
  );
}

export function TopBarIcon() {
  return <Icon name="shield" />;
}
