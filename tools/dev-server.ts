import { createServer } from 'node:http';
import worker from '../src/worker/index.ts';

const port = Number(process.env.PORT ?? 8787);

const server = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
  const headers = Object.entries(request.headers).map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : (value ?? '')]);
  const incoming = new Request(`http://127.0.0.1:${port}${request.url ?? '/'}`, {
    method: request.method ?? 'GET',
    headers: new Headers(headers as [string, string][]),
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : body,
  });
  try {
    const result = await worker.fetch(incoming, {});
    const payload = Buffer.from(await result.arrayBuffer());
    response.writeHead(result.status, Object.fromEntries(result.headers.entries()));
    response.end(payload);
  } catch (error) {
    response.writeHead(500, { 'Content-Type': 'text/plain' });
    response.end((error as Error).message);
  }
});

server.listen(port, () => {
  console.log(`worker dev server on http://127.0.0.1:${port}`);
});
