import type { TxtBuild } from '../../../domain/entities/txt-file.ts';
import { Icon } from '../../components/icon.tsx';
import { Module } from '../../components/module.tsx';
import { bytesLabel } from '../../format/format.ts';

export function TxtManifestCard({ txt, manifestHash }: { txt: TxtBuild; manifestHash: string }) {
  return (
    <Module title="Manifest" aside="manifest.json">
      <div className="panel-pad">
        <div className={`presence${txt.verified ? '' : ' failed'}`}>
          <Icon name={txt.verified ? 'check' : 'warning'} size={14} />
          <span className="txt">{txt.verified ? 'Every file copied byte for byte' : 'Copy check failed'}</span>
          <span className="n">
            {txt.entries.length} / {txt.entries.length}
          </span>
        </div>
        <div className="crow">
          <span className="l">Txt files</span>
          <span className="v">{txt.entries.length}</span>
        </div>
        <div className="crow">
          <span className="l">Content</span>
          <span className="v">{bytesLabel(txt.bytes)}</span>
        </div>
        <div className="crow">
          <span className="l">Excluded by you</span>
          <span className="v">
            {txt.excluded?.files ?? 0} <em>files · {bytesLabel(txt.excluded?.bytes ?? 0)}</em>
          </span>
        </div>
        <div className="crow">
          <span className="l">Binary skipped</span>
          <span className="v">{txt.binaryFiles.length}</span>
        </div>
        <div className="divider" />
        <div className="corner" style={{ marginBottom: 7 }}>
          Manifest sha256
        </div>
        <div className="hash">
          {manifestHash.slice(0, 12)}…{manifestHash.slice(-6)}
        </div>
      </div>
    </Module>
  );
}
