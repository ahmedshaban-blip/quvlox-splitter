import { handleApiRequest, type WorkerEnv } from './handler.ts';

export type Env = WorkerEnv;

export default {
  fetch(request: Request, env: Env = {}): Promise<Response> {
    return handleApiRequest(request, env);
  },
};
