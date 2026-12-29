import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listTree } from '../src/data/github/github-api.ts';
import { listFromLink } from '../src/data/github/folder-zip.ts';
import { describeStatus } from '../src/data/github/http-errors.ts';

interface Call { readonly url: string; readonly auth: string | null }

/** Answer every GitHub request with one status, and remember what was asked. */
function stub(status: number, headers: Record<string, string> = {}, body = '{}'): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const sent = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url: String(input), auth: sent.Authorization ?? null });
    return new Response(body, { status, headers });
  }) as typeof fetch;
  return calls;
}

const refuses = (pattern: RegExp) => (error: Error): boolean => {
  assert.match(error.message, pattern);
  return true;
};

test('an exhausted anonymous limit names the limit and both ways out', async () => {
  stub(403, { 'x-ratelimit-remaining': '0' });
  await assert.rejects(listTree('o', 'r', 'main'), refuses(/unauthenticated limit for this network is used up/));
  await assert.rejects(listTree('o', 'r', 'main'), refuses(/Wait for it to reset/));
  await assert.rejects(listTree('o', 'r', 'main'), refuses(/Add token above this card/));
});

test('an exhausted limit on a token talks about the token, not the network', () => {
  const copy = describeStatus(403, true, true);
  assert.match(copy, /token has used its hourly GitHub allowance/);
  assert.doesNotMatch(copy, /unauthenticated/);
});

test('a plain 403 with a token says the token cannot read this repository', async () => {
  stub(403, { 'x-ratelimit-remaining': '4999' });
  await assert.rejects(listTree('o', 'r', 'main', 'tok'), refuses(/cannot read this repository/));
});

test('a plain 403 without a token points at private repositories', () => {
  const copy = describeStatus(403, false);
  assert.match(copy, /If the repository is private, add a token/);
  assert.doesNotMatch(copy, /Wait for it to reset/, 'a private repository is not a rate limit');
});

test('a rejected token says so instead of telling the user to wait', () => {
  const copy = describeStatus(401, true);
  assert.match(copy, /did not accept the token/);
  assert.doesNotMatch(copy, /Wait for it to reset/);
});

test('a 404 still talks about the repository, not the allowance', () => {
  const copy = describeStatus(404, false);
  assert.match(copy, /not found/i);
  assert.doesNotMatch(copy, /allowance|Wait for it to reset/);
});

test('the token the card is given is the one GitHub receives', async () => {
  const calls = stub(200, {}, JSON.stringify({ sha: 'a'.repeat(40), tree: [] }));
  await listTree('o', 'r', 'main', 'tok');
  assert.equal(calls[0]?.auth, 'Bearer tok');
  const anonymous = stub(200, {}, JSON.stringify({ sha: 'a'.repeat(40), tree: [] }));
  await listTree('o', 'r', 'main');
  assert.equal(anonymous[0]?.auth, null);
});

test('a rate-limited 403 while probing a branch is not mistaken for a missing branch', async () => {
  stub(403, { 'x-ratelimit-remaining': '0' });
  await assert.rejects(
    listFromLink('https://github.com/o/r/tree/feat/mirroring-studio-modes/src'),
    refuses(/unauthenticated limit for this network is used up/),
  );
});

test('a real 404 while probing still moves on to the next branch candidate', async () => {
  const calls = stub(404);
  await assert.rejects(
    listFromLink('https://github.com/o/r/tree/feat/x'),
    refuses(/Repository or branch not found/),
  );
  assert.ok(calls.length > 1, 'it tried more than one candidate before giving up');
});

test('a ref GitHub reports as 422 is a branch that is not there, not a mystery status', async () => {
  stub(422, {}, JSON.stringify({ message: 'No commit found for SHA: nope', status: '422' }));
  await assert.rejects(listTree('o', 'r', 'nope'), refuses(/Repository or branch not found/));
});
