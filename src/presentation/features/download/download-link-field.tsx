import { Icon } from '../../components/icon.tsx';

/** The link the card works from: a repository, or a folder inside one. */
export function DownloadLinkField({ url, onUrl, onEnter }: { url: string; onUrl: (value: string) => void; onEnter: () => void }) {
  return (
    <div className="field">
      <div className="label">Repository or folder link</div>
      <div className="input">
        <Icon name="download" size={12} />
        <input
          aria-label="Download link"
          value={url}
          spellCheck={false}
          placeholder="https://github.com/owner/repo/tree/branch/folder"
          onChange={(event) => onUrl(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') onEnter(); }}
        />
      </div>
      <div className="hint">A repository, or a folder inside one. Enter loads the tree, then tick what you want.</div>
    </div>
  );
}
