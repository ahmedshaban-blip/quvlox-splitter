import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bytesLabel } from '../src/presentation/format/format.ts';

test('every size carries its unit', () => {
  assert.equal(bytesLabel(0), '0 B');
  assert.equal(bytesLabel(204), '204 B');
  assert.equal(bytesLabel(1024), '1.0 KB');
  assert.equal(bytesLabel(1_048_576), '1.0 MB');
});
