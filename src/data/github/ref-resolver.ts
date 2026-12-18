export interface RemoteRefs {
  readonly head: string;
  readonly defaultBranch: string;
  readonly refs: ReadonlyMap<string, string>;
}

/** Decode the smart-HTTP pkt-line advertisement into a ref map. */
export function parseRefAdvertisement(payload: Uint8Array): RemoteRefs {
  const text = new TextDecoder('utf-8').decode(payload);
  const refs = new Map<string, string>();
  let head = '';
  let defaultBranch = '';
  let index = 0;

  while (index + 4 <= text.length) {
    const length = Number.parseInt(text.slice(index, index + 4), 16);
    if (!Number.isFinite(length)) break;
    if (length === 0) {
      index += 4;
      continue;
    }
    const line = text.slice(index + 4, index + length);
    index += length;
    if (line.startsWith('#')) continue;
    const space = line.indexOf(' ');
    if (space === -1) continue;
    const sha = line.slice(0, space);
    const [rawName, caps] = line.slice(space + 1).split('\u0000');
    const name = (rawName ?? '').replace(/[\r\n]+$/, '');
    if (!name || !/^[0-9a-f]{40}$/.test(sha)) continue;
    refs.set(name, sha);
    if (name === 'HEAD') {
      head = sha;
      const match = /symref=HEAD:refs\/heads\/(\S+)/.exec(caps ?? '');
      if (match) defaultBranch = match[1] as string;
    }
  }
  return { head, defaultBranch, refs };
}

export function resolveRef(refs: RemoteRefs, branch: string): string | undefined {
  if (branch === 'HEAD' || branch === '') return refs.head || refs.refs.get('HEAD');
  return (
    refs.refs.get(`refs/heads/${branch}`) ??
    refs.refs.get(`refs/tags/${branch}^{}`) ??
    refs.refs.get(`refs/tags/${branch}`)
  );
}
