import { RepoAccessError } from './http-errors.ts';

function worthRetryingWithout(error: unknown): boolean {
  return error instanceof RepoAccessError && [401, 403, 404].includes(error.status);
}

/**
 * A token that cannot read a public repository must not stop the run: retry once
 * without it, and only report the token's error if the anonymous try fails too.
 */
export async function withTokenFallback<T>(token: string | undefined, call: (token?: string) => Promise<T>): Promise<T> {
  if (!token) return call(undefined);
  try {
    return await call(token);
  } catch (error) {
    if (!worthRetryingWithout(error)) throw error;
    try {
      return await call(undefined);
    } catch {
      throw error;
    }
  }
}
