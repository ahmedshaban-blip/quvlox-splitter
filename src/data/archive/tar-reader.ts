export interface TarEntry {
  readonly path: string;
  readonly kind: 'file' | 'symlink';
  readonly bytes: Uint8Array;
  readonly linkTarget?: string;
}

const BLOCK = 512;

function readString(block: Uint8Array, offset: number, length: number): string {
  const slice = block.subarray(offset, offset + length);
  const end = slice.indexOf(0);
  return new TextDecoder('latin1').decode(end === -1 ? slice : slice.subarray(0, end));
}

function readOctal(block: Uint8Array, offset: number, length: number): number {
  const text = readString(block, offset, length).trim();
  if (text === '') return 0;
  const value = Number.parseInt(text, 8);
  return Number.isFinite(value) ? value : 0;
}

/** pax records are "<length> key=value\n" repeated. */
function parsePax(bytes: Uint8Array): Record<string, string> {
  const text = new TextDecoder('utf-8').decode(bytes);
  const fields: Record<string, string> = {};
  let index = 0;
  while (index < text.length) {
    const space = text.indexOf(' ', index);
    if (space === -1) break;
    const length = Number.parseInt(text.slice(index, space), 10);
    if (!Number.isFinite(length) || length <= 0) break;
    const record = text.slice(space + 1, index + length - 1);
    const equals = record.indexOf('=');
    if (equals > 0) fields[record.slice(0, equals)] = record.slice(equals + 1);
    index += length;
  }
  return fields;
}

export function readTar(buffer: Uint8Array): TarEntry[] {
  const entries: TarEntry[] = [];
  let offset = 0;
  let longName: string | null = null;
  let paxPath: string | null = null;

  while (offset + BLOCK <= buffer.length) {
    const header = buffer.subarray(offset, offset + BLOCK);
    if (header.every((byte) => byte === 0)) break;
    const size = readOctal(header, 124, 12);
    const type = String.fromCharCode(header[156] ?? 0);
    const name = readString(header, 0, 100);
    const prefix = readString(header, 345, 155);
    const dataStart = offset + BLOCK;
    const data = buffer.subarray(dataStart, dataStart + size);
    offset = dataStart + Math.ceil(size / BLOCK) * BLOCK;

    if (type === 'L') {
      longName = readString(data, 0, data.length);
      continue;
    }
    if (type === 'x') {
      paxPath = parsePax(data).path ?? paxPath;
      continue;
    }
    if (type === 'g' || type === 'K') continue;

    const full = paxPath ?? longName ?? (prefix ? `${prefix}/${name}` : name);
    paxPath = null;
    longName = null;

    if (type === '0' || type === '\u0000' || type === '7') {
      entries.push({ path: full, kind: 'file', bytes: data });
    } else if (type === '2') {
      entries.push({ path: full, kind: 'symlink', bytes: new Uint8Array(), linkTarget: readString(header, 157, 100) });
    }
  }
  return entries;
}
