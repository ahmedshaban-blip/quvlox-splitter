import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bearerToken, describeStatus } from '../src/data/github/http-errors.ts';

test('401 names the fix: reissue the token', () => {
  const message = describeStatus(401, true);
  assert.match(message, /did not accept the token/);
  assert.match(message, /create a new one/);
});

test('401 without a token asks for one', () => {
  assert.match(describeStatus(401, false), /private\. Add a token/);
});

test('403 names the scope fix', () => {
  const message = describeStatus(403, true);
  assert.match(message, /Contents: Read-only/);
  assert.match(message, /select this repository/);
});

test('404 with a token explains GitHub hiding the repo, not a typo', () => {
  const message = describeStatus(404, true);
  assert.match(message, /selects this repository/);
  assert.match(message, /Contents: Read-only/);
  assert.doesNotMatch(message, /^Repository or branch not found/);
});

test('404 without a token still mentions the URL and the private case', () => {
  const message = describeStatus(404, false);
  assert.match(message, /URL and branch/);
  assert.match(message, /private repository needs a token/);
});

test('a token header is trimmed, and whitespace counts as no token', () => {
  assert.equal(bearerToken('Bearer   ghp_abc  '), 'ghp_abc');
  assert.equal(bearerToken('   '), undefined);
  assert.equal(bearerToken(''), undefined);
  assert.equal(bearerToken(null), undefined);
  assert.equal(bearerToken('Bearer '), undefined);
});
