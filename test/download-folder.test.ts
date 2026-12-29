import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listFromLink } from '../src/data/github/folder-zip.ts';
import { listingUnder } from '../src/domain/services/folder-url.ts';

const TREE = [
  { path: 'src/app.tsx', type: 'blob', size: 100 },
  { path: 'src/presentation/a.ts', type: 'blob', size: 200 },
  { path: 'src2/b.ts', type: 'blob', size: 300 },
  { path: 'README.md', type: 'blob', size: 10 },
  { path: 'docs', type: 'tree' },
];
const refs = new Set(['main', 'instinct/feat/motion']);

/** The three GitHub answers the listing needs, and what GitHub really says for a ref that is not there. */
function stubGitHub(): string[] {
  const calls: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    const commit = url.match(/\/commits\/(.+)$/);
    if (commit) {
      const ref = decodeURIComponent(commit[1]);
      // Measured against api.github.com: an unresolvable ref is 422, not 404.
      if (!refs.has(ref)) {
        return Response.json({ message: `No commit found for SHA: ${ref}`, status: '422' }, { status: 422 });
      }
      return Response.json({ sha: 'a'.repeat(40) });
    }
    if (url.includes('/git/trees/')) return Response.json({ tree: TREE });
    if (/\/repos\/[^/]+\/[^/]+$/.test(url)) return Response.json({ default_branch: 'main' });
    return new Response('not found', { status: 404 });
  }) as typeof fetch;
  return calls;
}

test('a whole repository link lists every file and names no folder', async () => {
  stubGitHub();
  const listing = await listFromLink('https://github.com/o/r');
  assert.equal(listing.folder, null);
  assert.equal(listing.branch, 'main');
  assert.deepEqual([...listing.paths].sort(), ['README.md', 'src/app.tsx', 'src/presentation/a.ts', 'src2/b.ts']);
  assert.equal(listing.sizes.get('src/app.tsx'), 100);
});

test('a folder link narrows the tree to that folder and keeps its repository paths', async () => {
  stubGitHub();
  const listing = await listFromLink('https://github.com/o/r/tree/main/src');
  assert.equal(listing.folder, 'src');
  assert.deepEqual(listing.paths, ['src/app.tsx', 'src/presentation/a.ts']);
  assert.equal(listing.sizes.get('src/presentation/a.ts'), 200);
  assert.equal(listing.sizes.has('src2/b.ts'), false, 'a sibling folder with the same prefix stays out');
});

test('a folder link on a branch with slashes narrows the same way', async () => {
  stubGitHub();
  const listing = await listFromLink('https://github.com/o/r/tree/instinct/feat/motion/src/presentation');
  assert.equal(listing.branch, 'instinct/feat/motion');
  assert.equal(listing.folder, 'src/presentation');
  assert.deepEqual(listing.paths, ['src/presentation/a.ts']);
});

test('a folder that is not in the branch is refused instead of listing the repository', async () => {
  stubGitHub();
  await assert.rejects(
    () => listFromLink('https://github.com/o/r/tree/main/does-not-exist'),
    /That folder is not in that branch/,
  );
});

test('a link that points at a file is refused with its own message', async () => {
  stubGitHub();
  await assert.rejects(() => listFromLink('https://github.com/o/r/tree/main/README.md'), /points at a file/);
});

test('a link to a branch that does not exist is refused', async () => {
  stubGitHub();
  await assert.rejects(() => listFromLink('https://github.com/o/r/tree/nope/src'), /Repository or branch not found/);
});

test('a ref GitHub cannot resolve is not a failed run: the ladder moves on to the next candidate', async () => {
  const calls = stubGitHub();
  // /tree/main/src makes "main/src" the longest candidate, and api.github.com answers
  // 422 "No commit found for SHA: main/src" for it, not 404.
  const listing = await listFromLink('https://github.com/o/r/tree/main/src');
  assert.equal(listing.branch, 'main');
  assert.equal(listing.folder, 'src');
  assert.deepEqual(listing.paths, ['src/app.tsx', 'src/presentation/a.ts']);
  assert.ok(calls.some((url) => url.endsWith('/commits/main%2Fsrc')), 'the longest candidate was probed first');
  assert.ok(calls.some((url) => url.endsWith('/commits/main')), 'and the ladder then tried the branch that exists');
});

test('listingUnder keeps sizes, respects the path boundary and reports an empty folder', () => {
  const paths = ['src/app.tsx', 'src/deep/a.ts', 'src2/b.ts'];
  const sizes = new Map(paths.map((path, index) => [path, (index + 1) * 10]));
  assert.deepEqual(listingUnder(paths, sizes, 'src')?.paths, ['src/app.tsx', 'src/deep/a.ts']);
  assert.equal(listingUnder(paths, sizes, 'src')?.sizes.get('src/deep/a.ts'), 20);
  assert.deepEqual(listingUnder(paths, sizes, null)?.paths, paths);
  assert.equal(listingUnder(paths, sizes, 'nope'), null);
});
