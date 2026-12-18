import type { TxtBuild, TxtEntry } from '../../../domain/entities/txt-file.ts';
import { Button } from '../../components/button.tsx';
import { Icon } from '../../components/icon.tsx';
import { Module } from '../../components/module.tsx';
import { bytesLabel, timeLabel } from '../../format/format.ts';
import { TxtManifestCard } from './txt-manifest-card.tsx';
import { TxtTable } from './txt-table.tsx';

export function TxtResultsScreen({ txt, zipBytes, manifestHash, source, branch, elapsedMs, onDownloadAll, onDownloadFile, onClear }: {
  txt: TxtBuild;
  zipBytes: number;
  manifestHash: string;
  source: string;
  branch: string;
  elapsedMs: number;
  onDownloadAll: () => void;
  onDownloadFile: (entry: TxtEntry) => void;
  onClear: () => void;
}) {
  return (
    <>
      <div className="res-head">
        <div>
          <div className="corner kicker-dark">04 &mdash; Results &middot; one txt per file</div>
          <h2>
            {txt.entries.length} txt {txt.entries.length === 1 ? 'file' : 'files'}.
          </h2>
          <div className="sub">
            {bytesLabel(txt.bytes)} of text &middot; {txt.excluded?.files ?? 0} files left out &middot; {timeLabel(elapsedMs)}
          </div>
        </div>
        <div className="res-actions">
          <span className="corner">zip &middot; {bytesLabel(zipBytes)}</span>
          <Button onClick={onDownloadAll}>
            <Icon name="download" size={14} /> Download all
          </Button>
        </div>
      </div>

      <div className="grid2">
        <div className="col">
          <TxtTable entries={txt.entries} naming={txt.naming} onDownload={onDownloadFile} />
          <Module title="" className="ticker three">
            <div style={{ borderLeft: 'none' }}>
              <div className="k">Content</div>
              <div className="v">
                original bytes<em>no header</em>
              </div>
            </div>
            <div>
              <div className="k">Folders</div>
              <div className="v">
                kept as they are<em>zip paths</em>
              </div>
            </div>
            <div>
              <div className="k">Name</div>
              <div className="v">
                {txt.naming === 'convert' ? 'path + .txt' : 'original extension'}<em>{txt.naming === 'convert' ? 'added, not replaced' : 'kept as it is'}</em>
              </div>
            </div>
          </Module>
        </div>
        <div className="col">
          <TxtManifestCard txt={txt} manifestHash={manifestHash} />
          <Module title="This run">
            <div className="panel-pad" style={{ paddingBottom: 14 }}>
              <div className="crow">
                <span className="l">Source</span>
                <span className="v" style={{ fontSize: 11 }} title={`${source} · ${branch}`}>
                  {source} · {branch}
                </span>
              </div>
              <div className="crow">
                <span className="l">Mode</span>
                <span className="v" style={{ fontSize: 11 }}>
                  {txt.naming === 'convert' ? 'one file each, converted to .txt' : 'one file each, original extension kept'}
                </span>
              </div>
              <div className="crow" style={{ borderBottom: 'none' }}>
                <span className="l">Text copied</span>
                <span className="v">{bytesLabel(txt.bytes)}</span>
              </div>
              <div className="divider" />
              <Button variant="danger" onClick={onClear} style={{ width: '100%' }}>
                Pick files again
              </Button>
            </div>
          </Module>
        </div>
      </div>
    </>
  );
}
