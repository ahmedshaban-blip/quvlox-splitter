const encoder = new TextEncoder();

function octal(value: number, length: number): string {
  return value.toString(8).padStart(length - 1, '0') + '\0';
}

function header(name: string, size: number, type: string): Uint8Array {
  const block = new Uint8Array(512);
  const write = (text: string, offset: number): void => {
    block.set(encoder.encode(text), offset);
  };
  write(name, 0);
  write(octal(0o644, 8), 100);
  write(octal(0, 8), 108);
  write(octal(0, 8), 116);
  write(octal(size, 12), 124);
  write(octal(0, 12), 136);
  write('        ', 148);
  write(type, 156);
  write('ustar\0', 257);
  write('00', 263);
  let checksum = 0;
  for (const byte of block) checksum += byte;
  write(octal(checksum, 8).replace('\0', ' '), 148);
  return block;
}

/** Build a .tar.gz in memory for tests: one root folder, then each file. */
export async function makeArchive(root: string, files: Record<string, string | Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  for (const [path, content] of Object.entries(files)) {
    const bytes = typeof content === 'string' ? encoder.encode(content) : content;
    parts.push(header(`${root}/${path}`, bytes.length, '0'), bytes);
    const pad = (512 - (bytes.length % 512)) % 512;
    if (pad > 0) parts.push(new Uint8Array(pad));
  }
  parts.push(new Uint8Array(1024));
  const tar = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    tar.set(part, offset);
    offset += part.length;
  }
  const stream = new Blob([tar as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
