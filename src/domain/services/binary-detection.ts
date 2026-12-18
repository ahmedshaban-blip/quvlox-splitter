import { extensionOf } from './section-format.ts';

/** Extensions never worth pasting into a model, checked before any byte scan. */
export const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'bmp', 'ico', 'webp', 'tif', 'tiff',
  'psd', 'pdf', 'eps', 'ai',
  'zip', 'gz', 'tgz', 'bz2', 'xz', '7z', 'rar', 'tar', 'zst',
  'exe', 'dll', 'so', 'dylib', 'a', 'lib', 'o', 'obj', 'class',
  'jar', 'apk', 'aab', 'ipa', 'deb', 'rpm', 'msi', 'dmg', 'pdb',
  'mp3', 'mp4', 'm4a', 'mov', 'avi', 'wav', 'flac', 'ogg', 'webm',
  'mkv', 'opus',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'db', 'sqlite', 'sqlite3', 'realm', 'mdb',
  'pyc', 'pyo', 'pyd', 'whl', 'npy', 'npz', 'pkl', 'pickle', 'bin',
  'wasm', 'keystore', 'jks', 'dex', 'pak', 'unity3d',
]);

export const SKIP_DIRECTORIES = new Set([
  '.git', '.idea', '.vscode', '.dart_tool', 'build', 'node_modules', '.gradle',
]);

export function hasBinaryExtension(rel: string): boolean {
  return BINARY_EXTENSIONS.has(extensionOf(rel));
}

/** Any NUL byte anywhere means binary; a text-looking header does not save it. */
export function isBinaryContent(bytes: Uint8Array): boolean {
  return bytes.includes(0);
}

export function underSkippedDirectory(rel: string): boolean {
  const parts = rel.split('/');
  parts.pop();
  return parts.some((part) => SKIP_DIRECTORIES.has(part));
}
