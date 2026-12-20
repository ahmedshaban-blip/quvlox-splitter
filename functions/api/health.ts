import { handleApiRequest } from '../../src/worker/handler.ts';

/** Pages Function: the same handler, served same-origin at /api/health. */
export const onRequest = (context: { request: Request }): Promise<Response> => handleApiRequest(context.request, {});
