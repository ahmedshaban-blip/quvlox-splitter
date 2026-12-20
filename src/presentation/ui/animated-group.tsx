'use client';
/**
 * Vendored from Motion Primitives (motion-primitives.com), "Animated Group".
 * Trimmed to the presets this site uses. Source: https://motion-primitives.com/c/animated-group.json
 */
import { motion, type Variants } from 'motion/react';
import type { ReactNode } from 'react';

export type GroupPreset = 'fade' | 'slide' | 'blur-slide' | 'scale';

const container: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

const presets: Record<GroupPreset, Variants> = {
  fade: { hidden: { opacity: 0 }, visible: { opacity: 1 } },
  slide: { hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } },
  'blur-slide': {
    hidden: { opacity: 0, y: 10, filter: 'blur(4px)' },
    visible: { opacity: 1, y: 0, filter: 'blur(0px)' },
  },
  scale: { hidden: { opacity: 0, scale: 0.97 }, visible: { opacity: 1, scale: 1 } },
};

export function AnimatedGroup({ children, className, preset = 'slide' }: {
  children: ReactNode;
  className?: string;
  preset?: GroupPreset;
}) {
  return (
    <motion.div
      className={className}
      variants={container}
      initial="hidden"
      animate="visible"
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** One child of AnimatedGroup; anything else inside the group will not animate. */
export function GroupItem({ children, className, preset = 'slide' }: {
  children: ReactNode;
  className?: string;
  preset?: GroupPreset;
}) {
  return (
    <motion.div className={className} variants={presets[preset]}>
      {children}
    </motion.div>
  );
}
