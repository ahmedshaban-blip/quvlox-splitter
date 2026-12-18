import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GitHubRepoSource } from '../src/data/github/github-repo-source.ts';
import { RepoAccessError } from '../src/data/github/http-errors.ts';
import { RepoRef } from '../src/domain/values/repo-ref.ts';

const sha = 'c'.repeat(40);
const archive = new Uint8Array([1, 2, 3]);

function pkt(line: string): string {
  return (line.length + 4).toString(16).padStart(4, '0') + line;
}

const advertisement = new TextEncoder().encode(
  pkt('# service=git-upload-pack\n') + '0000' + pkt(`${sha} HEAD\u0000symref=HEAD:refs/heads/main`) + pkt(`${sha} refs/heads/main`) + '0000',
);

interface Call {
  readonly url: string;
  readonly authorization?: string;
}

function stub(status = 200): { fetchImpl: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, authorization: headers.Authorization });
    if (status !== 200) return new Response('nope', { status });
    if (url.includes('info/refs')) return new Response(advertisement, { status: 200 });
    return new Response(archive, { status: 200 });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const repo = RepoRef.of('ahmedshaban-blip', 'todo-tasks', 'main');

test('resolves the branch, then pulls that exact commit', async () => {
  const { fetchImpl, calls } = stub();
  const snapshot = await new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl })
    .fetchSnapshot(repo);
  assert.equal(snapshot.commit, sha);
  assert.equal(snapshot.defaultBranch, 'main');
  assert.deepEqual([...snapshot.archive], [...archive]);
  assert.ok(calls[1]?.url.endsWith(`/tar.gz/${sha}`));
  assert.equal(calls[0]?.authorization, undefined, 'no token sent when none was given');
});

test('a token rides along on every request as Basic, never in the url', async () => {
  const { fetchImpl, calls } = stub();
  await new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl })
    .fetchSnapshot(repo, { token: 'ghp_secret' });
  assert.equal(calls.length, 2);
  const expected = `Basic ${Buffer.from('x-access-token:ghp_secret', 'utf8').toString('base64')}`;
  for (const call of calls) {
    assert.equal(call.authorization, expected);
    assert.equal(call.url.includes('ghp_secret'), false);
  }
});

test('a token that cannot read a public repo falls back to anonymous', async () => {
  const calls: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const isFirst = calls.length === 1;
    if (isFirst) return new Response('bad credentials', { status: 401 });
    if (url.includes('info/refs')) return new Response(advertisement, { status: 200 });
    return new Response(archive, { status: 200 });
  }) as typeof fetch;
  const snapshot = await new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl })
    .fetchSnapshot(repo, { token: 'ghp_stale' });
  assert.equal(snapshot.commit, sha);
  assert.equal(calls.length, 3, 'one failed attempt, then anonymous refs and tarball');
});

test('a private repo with a bad token reports the token error, not a silent retry', async () => {
  const fetchImpl = (async () => new Response('nope', { status: 404 })) as typeof fetch;
  await assert.rejects(
    () => new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl })
      .fetchSnapshot(repo, { token: 'ghp_bad' }),
    (error: unknown) => error instanceof RepoAccessError && /selects this repository/.test(error.message),
  );
});

test('401 without a token asks for one, with a token says it was rejected', async () => {
  const anonymous = stub(401);
  await assert.rejects(
    () => new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl: anonymous.fetchImpl }).fetchSnapshot(repo),
    (error: unknown) => error instanceof RepoAccessError && error.status === 401 && error.message.includes('private'),
  );
  const signed = stub(401);
  await assert.rejects(
    () => new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl: signed.fetchImpl }).fetchSnapshot(repo, { token: 'bad' }),
    (error: unknown) => error instanceof RepoAccessError && error.message.includes('did not accept the token'),
  );
});

test('404 with a token reads as GitHub hiding the repo, with the fix', async () => {
  const { fetchImpl } = stub(404);
  await assert.rejects(
    () => new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl }).fetchSnapshot(repo, { token: 'ghp_x' }),
    (error: unknown) => error instanceof RepoAccessError && /selects this repository/.test(error.message),
  );
});

test('404 without a token reads as not found plus the private hint', async () => {
  const { fetchImpl } = stub(404);
  await assert.rejects(
    () => new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl }).fetchSnapshot(repo),
    (error: unknown) => error instanceof RepoAccessError && /private repository needs a token/.test(error.message),
  );
});

test('403 names the scope fix, not just "refused"', async () => {
  const { fetchImpl } = stub(403);
  await assert.rejects(
    () => new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl }).fetchSnapshot(repo, { token: 'ghp_x' }),
    (error: unknown) => error instanceof RepoAccessError && /Contents: Read-only/.test(error.message),
  );
});

test('a whitespace token is not forwarded as a credential', async () => {
  const { fetchImpl, calls } = stub();
  await new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl })
    .fetchSnapshot(repo, { token: '   ' });
  assert.equal(calls[0]?.authorization, undefined);
  assert.equal(calls[1]?.authorization, undefined);
});

test('a branch that is not advertised fails before the tarball call', async () => {
  const { fetchImpl, calls } = stub();
  await assert.rejects(
    () => new GitHubRepoSource({ web: 'https://github.com', codeload: 'https://codeload.github.com', fetchImpl })
      .fetchSnapshot(RepoRef.of('ahmedshaban-blip', 'todo-tasks', 'nope')),
    (error: unknown) => error instanceof RepoAccessError && error.message.includes('does not exist'),
  );
  assert.equal(calls.length, 1);
});
