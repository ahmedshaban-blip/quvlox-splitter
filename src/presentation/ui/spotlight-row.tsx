'use client';
/**
 * Row spotlight in the manner of Aceternity UI's "Spotlight" cards (ui.aceternity.com),
 * rebuilt with a CSS variable and a pointer listener: no Tailwind plugin, no extra runtime.
 */
import { useRef, type ReactNode } from 'react';

export function SpotlightRow({ children, className }: { children: ReactNode; className?: string }) {
  const node = useRef<HTMLTableRowElement>(null);

  const move = (event: React.PointerEvent<HTMLTableRowElement>): void => {
    const element = node.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    element.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    element.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  };

  return (
    <tr ref={node} className={`spot-row ${className ?? ''}`} onPointerMove={move}>
      {children}
    </tr>
  );
}
