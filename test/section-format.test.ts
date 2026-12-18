import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSection, extensionOf, longestBacktickRun, normalise } from '../src/domain/services/section-format.ts';

test('suffix follows pathlib rules', () => {
  assert.equal(extensionOf('lib/main.dart'), 'dart');
  assert.equal(extensionOf('Makefile'), '');
  assert.equal(extensionOf('.gitignore'), '');
  assert.equal(extensionOf('.env.local'), 'local');
  assert.equal(extensionOf('a.tar.gz'), 'gz');
  assert.equal(extensionOf('dir.d/file'), '');
});

test('normalises newlines and adds one trailing newline', () => {
  assert.equal(normalise('a\r\nb\r'), 'a\nb\n');
  assert.equal(normalise('a\n'), 'a\n');
  assert.equal(normalise(''), '');
});

test('builds the headed fenced block byte for byte', () => {
  assert.equal(buildSection('lib/a.dart', 'void main() {}\n'), '\n## FILE: lib/a.dart\n\n```dart\nvoid main() {}\n```\n');
});

test('the fence outgrows backticks inside the file', () => {
  assert.equal(longestBacktickRun('a ``` b'), 3);
  const section = buildSection('x.md', 'has ``` inside\n');
  assert.ok(section.includes('````md\n'), 'fence grows to four backticks');
});
