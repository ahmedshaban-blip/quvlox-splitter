const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** latin-1 maps every byte to the same code point, exactly like python. */
function decodeLatin1(bytes: Uint8Array): string {
  let out = '';
  const step = 4096;
  for (let offset = 0; offset < bytes.length; offset += step) {
    out += String.fromCharCode(...bytes.subarray(offset, offset + step));
  }
  return out;
}

export interface Decoded {
  readonly text: string;
  readonly encoding: 'utf-8' | 'latin-1';
}

export function decodeText(bytes: Uint8Array): Decoded {
  try {
    return { text: UTF8.decode(bytes), encoding: 'utf-8' };
  } catch {
    return { text: decodeLatin1(bytes), encoding: 'latin-1' };
  }
}
