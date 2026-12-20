/**
 * Minimal ustar writer. The splitter's pipeline reads a tar.gz, so the fast path
 * rebuilds a tar from files fetched over HTTPS and everything downstream is unchanged.
 */
export interface TarInput {
  readonly path: string;
  readonly bytes: Uint8Array;
}

const BLOCK = 512;

function octal(value: number, length: number): string {
  return `${value.toString(8).padStart(length - 1, '0')}\0`;
}

function header(path: string, size: number): Uint8Array {
  const out = new Uint8Array(BLOCK);
  const put = (text: string, offset: number): void => {
    out.set(new TextEncoder().encode(text), offset);
  };
  let name = path;
  let prefix = '';
  if (name.length > 100) {
    const cut = name.lastIndexOf('/', 154);
    if (cut > 0) {
      prefix = name.slice(0, cut);
      name = name.slice(cut + 1);
    }
  }
  put(name.slice(0, 100), 0);
  put(octal(0o644, 8), 100);
  put(octal(0, 8), 108);
  put(octal(0, 8), 116);
  put(octal(size, 12), 124);
  put(octal(0, 12), 136);
  out.fill(0x20, 148, 156);
  put('0', 156);
  put('ustar\0', 257);
  put('00', 263);
  put('root', 265);
  put('root', 297);
  put(prefix.slice(0, 155), 345);
  let sum = 0;
  for (const byte of out) sum += byte;
  put(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return out;
}

export function buildTar(files: readonly TarInput[]): Uint8Array {
  const chunks: Uint8Array[] = [];
  for (const file of files) {
    chunks.push(header(file.path, file.bytes.length));
    chunks.push(file.bytes);
    const pad = (BLOCK - (file.bytes.length % BLOCK)) % BLOCK;
    if (pad > 0) chunks.push(new Uint8Array(pad));
  }
  chunks.push(new Uint8Array(BLOCK * 2));
  const total = chunks.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of chunks) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
