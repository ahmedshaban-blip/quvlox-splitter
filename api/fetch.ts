import { handleApiRequest } from '../src/worker/handler.ts';

export const config = { runtime: 'edge' };

/** Vercel's adapter: the same handler the Cloudflare Worker runs, no second copy. */
export default function handler(request: Request): Promise<Response> {
  return handleApiRequest(request, {});
}
