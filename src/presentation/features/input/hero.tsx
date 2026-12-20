import { motion, useReducedMotion } from 'motion/react';
import { SplitDiagram } from './split-diagram.tsx';

const HEADLINE = 'Turn a repository into LLM-ready parts.';

export function Hero() {
  const reduced = useReducedMotion();
  return (
    <section className="hero">
      <div className="hero-aurora" aria-hidden="true" />
      <div>
        <div className="kicker"><b>01</b> Input <span style={{ opacity: 0.5 }}>/</span> GitHub</div>
        <h1>
          {HEADLINE.split(' ').map((word, index) => (
            <motion.span
              key={`${word}-${index}`}
              className="hero-word"
              initial={reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.62, delay: 0.08 + index * 0.045, ease: [0.16, 1, 0.3, 1] }}
            >
              {word}
            </motion.span>
          )).flatMap((span, index) => (index === 0 ? [span] : [' ', span]))}
        </h1>
        <p>Paste a repo and a branch. Splitter pulls the tarball once, shows you the tree, and packs the files you tick into numbered part files under your size limit, with a manifest you can check line by line.</p>
      </div>
      <SplitDiagram parts={12} />
    </section>
  );
}
