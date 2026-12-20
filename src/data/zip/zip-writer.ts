import { crc32 } from './crc32.ts';

export interface ZipEntry {
  readonly name: string;
  readonly text?: string;
  /** Used as it is when present, so a copied file keeps its exact bytes. */
  readonly bytes?: Uint8Array;
}

const encoder = new TextEncoder();

function u16(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >>> 8) & 0xff]);
}

function u32(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff]);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

/** Files above this are stored, not deflated: copying is instant, compressing a big file is not. */
const DEFAULT_STORE_ABOVE = 256 * 1024;
const PACK_CONCURRENCY = 4;

async function mapLimit<T, R>(items: readonly T[], limit: number, run: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next;
        next += 1;
        results[index] = await run(items[index] as T, index);
      }
    }),
  );
  return results;
}

/**
 * A zip of whole files, deflated when the platform can and when it is worth it.
 * Anything above `storeAbove` is stored verbatim: the bytes are already the original
 * ones, so compressing them only costs time. Packing runs a few files at a time.
 */
export async function createZip(entries: readonly ZipEntry[], options?: { readonly storeAbove?: number; readonly method?: 'auto' | 'store' }): Promise<Uint8Array> {
  const storeAbove = options?.storeAbove ?? DEFAULT_STORE_ABOVE;
  const forceStore = options?.method === 'store';
  const raws = entries.map((entry) => entry.bytes ?? encoder.encode(entry.text ?? ''));
  const packed = await mapLimit(entries, PACK_CONCURRENCY, async (entry, index) => {
    const raw = raws[index] as Uint8Array;
    if (forceStore || raw.length > storeAbove) return null;
    return deflate(raw);
  });
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const [index, entry] of entries.entries()) {
    const name = encoder.encode(entry.name);
    const raw = raws[index] as Uint8Array;
    const compressed = packed[index] ?? null;
    const body = compressed ?? raw;
    const method = compressed ? 8 : 0;
    const crc = crc32(raw);
    const local = concat([
      u32(0x04034b50), u16(20), u16(0x0800), u16(method), u16(0), u16(0x21),
      u32(crc), u32(body.length), u32(raw.length), u16(name.length), u16(0), name,
    ]);
    locals.push(local, body);
    centrals.push(concat([
      u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(method), u16(0), u16(0x21),
      u32(crc), u32(body.length), u32(raw.length), u16(name.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(offset), name,
    ]));
    offset += local.length + body.length;
  }

  const directory = concat(centrals);
  const end = concat([
    u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(directory.length), u32(offset), u16(0),
  ]);
  return concat([...locals, directory, end]);
}
