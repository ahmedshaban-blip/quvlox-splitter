import { Module } from '../../components/module.tsx';

export function FormatStrip() {
  return (
    <Module title="" className="ticker three">
      <div style={{ borderLeft: 'none' }}>
        <div className="k">File header</div>
        <div className="v">## FILE: path/to/file.ext</div>
      </div>
      <div>
        <div className="k">Order</div>
        <div className="v">alphabetical<em>by path</em></div>
      </div>
      <div>
        <div className="k">Boundary</div>
        <div className="v">never inside a file<em>whole sections</em></div>
      </div>
    </Module>
  );
}
