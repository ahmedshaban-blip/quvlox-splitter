import { Icon } from '../../components/icon.tsx';

export function TokenField({ token, open, onToken, onToggle }: { token: string; open: boolean; onToken: (value: string) => void; onToggle: () => void }) {
  return (
    <>
      <div className="token-row">
        <Icon name="lock" size={14} />
        <span className="t">Private repo</span>
        <span className="n">Sent through our Worker to GitHub for this run. Never stored.</span>
        <button type="button" className="act" onClick={onToggle} aria-expanded={open}>
          {open ? 'Hide' : 'Add token'}
        </button>
      </div>
      {open ? (
        <div className="field token-field">
          <label htmlFor="repo-token">Personal access token</label>
          <div className="input">
            <Icon name="lock" size={14} />
            <input
              id="repo-token"
              type="password"
              value={token}
              onChange={(event) => onToken(event.target.value)}
              placeholder="ghp_…"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <p className="hint">Used for this run only, in memory, and discarded when the request ends. Not stored, not logged, never put in a URL.</p>
        </div>
      ) : null}
    </>
  );
}
