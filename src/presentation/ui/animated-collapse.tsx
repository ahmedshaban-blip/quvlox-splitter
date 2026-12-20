'use client';
/**
 * Height-animated list item in the manner of Animate UI's accordion primitives
 * (animate-ui.com), rebuilt on motion/react. Used for tree rows so a folder opens
 * and closes instead of appearing.
 */
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

export function CollapseItem({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      style={{ overflow: 'hidden' }}
    >
      {children}
    </motion.div>
  );
}
