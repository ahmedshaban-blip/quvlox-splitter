import { SplitDiagram } from './split-diagram.tsx';

export function Hero() {
  return (
    <section className="hero">
      <div>
        <div className="kicker"><b>01</b> Input <span style={{ opacity: 0.5 }}>/</span> GitHub</div>
        <h1>Turn a repository into LLM-ready parts.</h1>
        <p>Paste a repo and a branch. Splitter pulls the tarball once, packs every text file into numbered part files under your size limit, and writes a manifest you can check line by line.</p>
      </div>
      <SplitDiagram parts={12} />
    </section>
  );
}
