import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRefAdvertisement, resolveRef } from '../src/data/github/ref-resolver.ts';

const sha = 'a'.repeat(40);
const other = 'b'.repeat(40);

function pkt(line: string): string {
  return (line.length + 4).toString(16).padStart(4, '0') + line;
}

const payload = new TextEncoder().encode(
  pkt('# service=git-upload-pack\n') +
    '0000' +
    pkt(`${sha} HEAD\u0000multi_ack symref=HEAD:refs/heads/main agent=git/2.40\n`) +
    pkt(`${sha} refs/heads/main`) +
    pkt(`${other} refs/heads/feature/x`) +
    pkt(`${other} refs/tags/v1`) +
    '0000',
);

test('reads HEAD, the default branch and every ref', () => {
  const refs = parseRefAdvertisement(payload);
  assert.equal(refs.head, sha);
  assert.equal(refs.defaultBranch, 'main');
  assert.equal(refs.refs.get('refs/heads/feature/x'), other);
});

test('resolves a branch name and falls back to HEAD', () => {
  const refs = parseRefAdvertisement(payload);
  assert.equal(resolveRef(refs, 'HEAD'), sha);
  assert.equal(resolveRef(refs, 'feature/x'), other);
  assert.equal(resolveRef(refs, 'v1'), other);
  assert.equal(resolveRef(refs, 'missing'), undefined);
});
