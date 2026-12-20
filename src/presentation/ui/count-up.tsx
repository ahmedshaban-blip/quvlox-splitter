'use client';
/**
 * Count-up number, React Bits' "CountUp" pattern (reactbits.dev) rebuilt on motion/react
 * so the site carries one animation runtime. Animates once on mount, then on value change.
 */
import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

export function CountUp({ value, format, className }: {
  value: number;
  format?: (value: number) => string;
  className?: string;
}) {
  const node = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const previous = useRef(0);

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    const render = (current: number): void => {
      element.textContent = format ? format(current) : Math.round(current).toLocaleString('en-US');
    };
    if (reduced) {
      render(value);
      previous.current = value;
      return;
    }
    const controls = animate(previous.current, value, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: render,
    });
    previous.current = value;
    return () => controls.stop();
  }, [value, format, reduced]);

  return <span ref={node} className={className} />;
}
