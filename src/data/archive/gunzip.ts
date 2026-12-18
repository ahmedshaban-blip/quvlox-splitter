/** Inflate a gzip stream with the platform's own decompressor. */
export async function gunzip(archive: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([archive as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
