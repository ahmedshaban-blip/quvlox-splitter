import { Module } from '../../components/module.tsx';
import type { LogLine } from '../../state/split-state.ts';

export function LogCard({ log }: { log: readonly LogLine[] }) {
  return (
    <Module title="Log" aside="this tab only">
      <div className="log">
        {log.slice(-7).map((line, index) => (
          <div key={`${line.at}-${index}`}>
            <span className="t">{line.at}</span> {line.text}
            {index === log.slice(-7).length - 1 ? <span className="cursor" /> : null}
          </div>
        ))}
      </div>
    </Module>
  );
}
