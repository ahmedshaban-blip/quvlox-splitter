import type { JSX } from 'react';

export type IconName = 'check' | 'play' | 'arrow' | 'download' | 'lock' | 'branch' | 'code' | 'shield' | 'warning';

const PATHS: Record<IconName, JSX.Element> = {
  check: <path d="M2 7.4 5.4 10.8 12 3.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />,
  play: <path d="M3.4 2.6v8.8L9.6 7z" fill="currentColor" />,
  arrow: <path d="M2.5 7h10M8.6 3.2 12.4 7l-3.8 3.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />,
  download: <path d="M7 1.6v8M3.6 6.6 7 10l3.4-3.4M2 12.4h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />,
  lock: <><rect x="2.6" y="6.2" width="8.8" height="6.2" rx="1.5" stroke="currentColor" strokeWidth="1.2" /><path d="M4.9 6.2V4.6a2.1 2.1 0 0 1 4.2 0v1.6" stroke="currentColor" strokeWidth="1.2" /></>,
  branch: <><circle cx="4" cy="3.2" r="1.6" stroke="currentColor" strokeWidth="1.2" /><circle cx="4" cy="10.8" r="1.6" stroke="currentColor" strokeWidth="1.2" /><circle cx="10" cy="5.2" r="1.6" stroke="currentColor" strokeWidth="1.2" /><path d="M4 4.8v4.4M10 6.8c0 1.8-1.4 2.4-3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></>,
  code: <path d="M5 4 2.4 7 5 10M9 4l2.6 3L9 10" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />,
  shield: <path d="M7 1.6 12 3.4v4.2c0 2.6-2 4.4-5 5.4-3-1-5-2.8-5-5.4V3.4z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />,
  warning: <><path d="M7 1.8 12.4 11H1.6z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /><path d="M7 5.4v2.6M7 9.4v.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></>,
};

export function Icon({ name, size = 13 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
