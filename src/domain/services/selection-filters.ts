import type { RepoFile } from '../entities/repo-file.ts';
import { extensionOf } from './section-format.ts';

export type FilterId = 'code-only' | 'no-tests' | 'no-assets';

export interface FilterSpec {
  readonly id: FilterId;
  readonly label: string;
  readonly keeps: (file: RepoFile) => boolean;
}

/** Source code worth reading on its own, without docs, config or data. */
const CODE_EXTENSIONS = new Set([
  'dart', 'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'vue', 'svelte', 'astro',
  'py', 'rb', 'php', 'java', 'kt', 'kts', 'scala', 'groovy', 'gradle',
  'swift', 'm', 'mm', 'go', 'rs', 'c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'hh',
  'cs', 'fs', 'vb', 'lua', 'pl', 'r', 'jl', 'ex', 'exs', 'erl', 'hrl',
  'hs', 'clj', 'cljs', 'zig', 'nim', 'sol', 'sh', 'bash', 'zsh', 'ps1', 'sql',
]);

const TEST_DIRECTORIES = new Set([
  'test', 'tests', '__tests__', 'spec', 'specs', 'e2e', 'test_driver',
  'integration_test', 'androidtest', 'uitests', 'testing',
]);

const TEST_FILE = /(^|[._-])(test|tests|spec|specs)\.(dart|ts|tsx|js|jsx|py|rb|java|kt|swift|cs|go|rs|php)$/i;

const ASSET_DIRECTORIES = new Set([
  'assets', 'asset', 'images', 'image', 'img', 'icons', 'fonts', 'static',
  'media', 'res', 'resources', 'screenshots', 'samples',
]);

const ASSET_EXTENSIONS = new Set([
  'svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'tif', 'tiff', 'psd', 'pdf',
  'ttf', 'otf', 'woff', 'woff2', 'eot', 'mp3', 'mp4', 'wav', 'mov', 'webm',
]);

function directoriesOf(path: string): string[] {
  const segments = path.split('/');
  segments.pop();
  return segments.map((segment) => segment.toLowerCase());
}

export function looksLikeTest(path: string): boolean {
  if (directoriesOf(path).some((segment) => TEST_DIRECTORIES.has(segment))) return true;
  return TEST_FILE.test(path);
}

export function looksLikeAsset(path: string): boolean {
  if (ASSET_EXTENSIONS.has(extensionOf(path))) return true;
  return directoriesOf(path).some((segment) => ASSET_DIRECTORIES.has(segment));
}

export const FILTERS: readonly FilterSpec[] = [
  { id: 'code-only', label: 'Code only', keeps: (file) => CODE_EXTENSIONS.has(extensionOf(file.path)) },
  { id: 'no-tests', label: 'No tests', keeps: (file) => !looksLikeTest(file.path) },
  { id: 'no-assets', label: 'No assets', keeps: (file) => !looksLikeAsset(file.path) },
];

export function filterSpec(id: FilterId): FilterSpec {
  return FILTERS.find((spec) => spec.id === id) as FilterSpec;
}
