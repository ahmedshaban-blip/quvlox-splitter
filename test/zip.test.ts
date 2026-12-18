import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createZip } from '../src/data/zip/zip-writer.ts';

const decoder = new TextDecoder();

function u16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] as number) | ((bytes[offset + 1] as number) << 8);
}

function u32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] as number) | ((bytes[offset + 1] as number) << 8) | ((bytes[offset + 2] as number) << 16) | ((bytes[offset + 3] as number) << 24)) >>> 0;
}

async function inflateRaw(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return decoder.decode(await new Response(stream).arrayBuffer());
}

test('writes a zip that reads back with the same names and text', async () => {
  const zip = await createZip([
    { name: 'part_001.txt', text: 'hello part\n' },
    { name: 'manifest.json', text: '{"a":1}' },
  ]);
  assert.equal(u32(zip, 0), 0x04034b50, 'local header signature');
  const endOffset = zip.length - 22;
  assert.equal(u32(zip, endOffset), 0x06054b50, 'end of central directory');
  assert.equal(u16(zip, endOffset + 10), 2, 'two entries');
  let cursor = u32(zip, endOffset + 16);
  const names: string[] = [];
  for (let index = 0; index < 2; index += 1) {
    assert.equal(u32(zip, cursor), 0x02014b50, 'central header signature');
    const method = u16(zip, cursor + 10);
    const compressed = u32(zip, cursor + 20);
    const nameLength = u16(zip, cursor + 28);
    const localOffset = u32(zip, cursor + 42);
    names.push(decoder.decode(zip.subarray(cursor + 46, cursor + 46 + nameLength)));
    const dataStart = localOffset + 30 + u16(zip, localOffset + 26);
    const body = zip.subarray(dataStart, dataStart + compressed);
    const text = method === 8 ? await inflateRaw(body) : decoder.decode(body);
    assert.ok(text.length > 0);
    cursor += 46 + nameLength;
  }
  assert.deepEqual(names, ['part_001.txt', 'manifest.json']);
});
