import { TextureButton } from '../../ui/texture-button.tsx';
import { bytesLabel } from '../../format/format.ts';

/** What is ticked, how big it is, and the one action. */
export function DownloadFooter({ ticked, bytes, zipping, label, disabled, onDownload }: {
  ticked: number;
  bytes: number;
  zipping: boolean;
  label: string;
  disabled: boolean;
  onDownload: () => void;
}) {
  return (
    <div className="form-foot">
      <span className="hint">
        {ticked} ticked · {bytesLabel(bytes)} · zip keeps the repository paths
      </span>
      <TextureButton tone="jade" onClick={onDownload} disabled={disabled || zipping}>
        {zipping ? label : ticked === 0 ? 'Download as zip' : `Download ${ticked} ${ticked === 1 ? 'file' : 'files'} as zip`}
      </TextureButton>
    </div>
  );
}
