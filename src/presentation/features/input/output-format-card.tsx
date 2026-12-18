import { Module } from '../../components/module.tsx';

export function OutputFormatCard() {
  return (
    <Module title="Output format" aside="plain text">
      <div className="panel-pad">
        <div className="code">{'## FILE: lib/main.dart\n```dart\nvoid main() => runApp(const App());\n```'}</div>
        <div className="spec-row" style={{ borderBottom: 'none', paddingBottom: 0 }}>
          <span className="k">Manifest</span>
          <span className="v mono">manifest.json<br /><span className="dim">part → files, bytes, sha256</span></span>
        </div>
      </div>
    </Module>
  );
}
