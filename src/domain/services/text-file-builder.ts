import type { FileInfo, SourceFile, TextFile } from '../entities/source-file.ts';
import { cpLength } from './python-compat.ts';
import { normalise } from './section-format.ts';
import { decodeText } from './text-decoding.ts';

export function toTextFile(entry: SourceFile): TextFile {
  const { text, encoding } = decodeText(entry.bytes);
  const body = normalise(text);
  return {
    path: entry.path,
    text,
    body,
    bytes: entry.bytes.length,
    chars: cpLength(body),
    lines: body.split('\n').length - 1,
    encoding,
    crlf: text.includes('\r\n'),
  };
}

export function toFileInfo(file: TextFile): FileInfo {
  return {
    path: file.path,
    bytes: file.bytes,
    chars: file.chars,
    lines: file.lines,
    encoding: file.encoding,
    crlf: file.crlf,
  };
}
