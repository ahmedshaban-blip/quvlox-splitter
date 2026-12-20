import { test } from 'node:test';
import assert from 'node:assert/strict';
import { branchCandidatesFrom, parseRepoUrl } from '../src/domain/services/repo-url-parser.ts';
import { resolveBranchCandidates } from '../src/domain/services/branch-resolver.ts';

const REFS = new Set(['main', 'feat/mirroring-studio-modes', 'instinct/feature/phase-1-engine']);

test('accepts the shapes people paste', () => {
  assert.equal(parseRepoUrl('https://github.com/a/b', '').ref.slug, 'a/b');
  assert.equal(parseRepoUrl('github.com/a/b.git', '').ref.slug, 'a/b');
  assert.equal(parseRepoUrl('https://github.com/a/b/', '').ref.slug, 'a/b');
  assert.equal(parseRepoUrl('https://github.com/a/b', 'dev').ref.branch, 'dev');
});

test('a plain repo url has no branch candidates and asks for the default branch', () => {
  const parsed = parseRepoUrl('https://github.com/a/b', '');
  assert.deepEqual(parsed.branchCandidates, []);
  assert.equal(parsed.ref.branch, 'HEAD');
  assert.equal(parsed.treeRemainder, null);
});

test('a tree link offers longest-first candidates', () => {
  assert.deepEqual(branchCandidatesFrom('main'), ['main']);
  assert.deepEqual(branchCandidatesFrom('main/some/folder'), ['main/some/folder', 'main/some', 'main']);
  assert.deepEqual(branchCandidatesFrom('feat/mirroring-studio-modes'), ['feat/mirroring-studio-modes', 'feat']);
  assert.deepEqual(
    branchCandidatesFrom('instinct/feature/phase-1-engine'),
    ['instinct/feature/phase-1-engine', 'instinct/feature', 'instinct'],
  );
});

test('trailing slash and .git suffix do not change the candidates', () => {
  assert.deepEqual(parseRepoUrl('https://github.com/a/b/tree/main/', '').branchCandidates, ['main']);
  assert.deepEqual(parseRepoUrl('https://github.com/a/b.git/tree/main', '').branchCandidates, ['main']);
  assert.equal(parseRepoUrl('https://github.com/a/b.git/tree/main', '').ref.name, 'b');
});

test('the real branch wins over a shorter prefix, and the rest is a subfolder', () => {
  const parsed = parseRepoUrl('https://github.com/ahmedshaban-blip/air-flutter/tree/feat/mirroring-studio-modes', '');
  const match = resolveBranchCandidates(parsed.branchCandidates, REFS, parsed.treeRemainder);
  assert.deepEqual(match, { branch: 'feat/mirroring-studio-modes', subfolder: null });
});

test('a slash-heavy branch resolves whole', () => {
  const parsed = parseRepoUrl('https://github.com/a/b/tree/instinct/feature/phase-1-engine', '');
  assert.deepEqual(resolveBranchCandidates(parsed.branchCandidates, REFS, parsed.treeRemainder), {
    branch: 'instinct/feature/phase-1-engine',
    subfolder: null,
  });
});

test('a branch followed by a folder reports the folder instead of swallowing it', () => {
  const parsed = parseRepoUrl('https://github.com/a/b/tree/main/some/folder', '');
  assert.deepEqual(resolveBranchCandidates(parsed.branchCandidates, REFS, parsed.treeRemainder), {
    branch: 'main',
    subfolder: 'some/folder',
  });
});

test('a branch that does not exist resolves to nothing', () => {
  const parsed = parseRepoUrl('https://github.com/a/b/tree/nope/not-a-branch', '');
  assert.equal(resolveBranchCandidates(parsed.branchCandidates, REFS, parsed.treeRemainder), null);
});

test('an explicit branch wins over the link', () => {
  const parsed = parseRepoUrl('https://github.com/a/b/tree/main', 'dev');
  assert.equal(parsed.ref.branch, 'dev');
  assert.deepEqual(parsed.branchCandidates, ['main']);
});

test('rejects other hosts and half urls', () => {
  assert.throws(() => parseRepoUrl('https://gitlab.com/a/b', ''), /github\.com/);
  assert.throws(() => parseRepoUrl('https://github.com/a', ''), /owner and a repository/);
  assert.throws(() => parseRepoUrl('   ', ''), /Paste a GitHub/);
});

test('a /blob/ link offers the same ladder, so a slash branch still resolves', () => {
  const parsed = parseRepoUrl('https://github.com/a/b/blob/instinct/feature/phase-1-engine/lib/main.dart', '');
  assert.deepEqual(parsed.branchCandidates[0], 'instinct/feature/phase-1-engine/lib/main.dart');
  const match = resolveBranchCandidates(parsed.branchCandidates, REFS, parsed.treeRemainder);
  assert.deepEqual(match, { branch: 'instinct/feature/phase-1-engine', subfolder: 'lib/main.dart' });
});

test('a /tree/ link with a two-slash branch resolves to the whole branch', () => {
  const parsed = parseRepoUrl('https://github.com/ahmedshaban-blip/flutter_sharez/tree/instinct/feat/quvlox-identity', '');
  const refs = new Set(['main', 'instinct/feat/quvlox-identity']);
  assert.deepEqual(resolveBranchCandidates(parsed.branchCandidates, refs, parsed.treeRemainder), {
    branch: 'instinct/feat/quvlox-identity',
    subfolder: null,
  });
});
