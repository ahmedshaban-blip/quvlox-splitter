export class RepoAccessError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'RepoAccessError';
    this.status = status;
  }
}

/**
 * GitHub answers 404 for a private repository the token cannot see, so the
 * message has to name the fix rather than repeat the status code.
 */
export function describeStatus(status: number, hasToken: boolean, rateLimited = false): string {
  if (rateLimited || status === 429) {
    return hasToken
      ? 'Your token has used its hourly GitHub allowance. Wait for it to reset (up to an hour), or paste a different token with Add token.'
      : "GitHub's unauthenticated limit for this network is used up (60 requests an hour). Wait for it to reset, or add a token with Add token above this card to use your own allowance.";
  }
  if (status === 401) {
    return hasToken
      ? 'GitHub did not accept the token. It may be expired or revoked: create a new one and paste it here.'
      : 'This repository is private. Add a token to read it.';
  }
  if (status === 403) {
    return hasToken
      ? 'The token works but cannot read this repository. Give it Contents: Read-only and select this repository (fine-grained), or the repo scope (classic).'
      : 'GitHub refused the request. If the repository is private, add a token.';
  }
  if (status === 404) {
    return hasToken
      ? 'GitHub will not show this repository to your token. Check that the token selects this repository with Contents: Read-only, and that the URL and branch are right.'
      : 'Repository or branch not found. Check the URL and branch name; a private repository needs a token.';
  }
  if (status === 429) return 'GitHub is rate limiting. Try again in a minute.';
  return `GitHub returned ${status}. Try again, and check the URL if it keeps failing.`;
}

/**
 * Git endpoints (github.com/.../info/refs and codeload) want HTTP Basic, not Bearer.
 * Measured: codeload answers a public repo 200 anonymously, 404 with a bogus Bearer,
 * and 200 with a bogus Basic, so Basic is the scheme it understands.
 */
export function gitAuthHeader(token: string): string {
  const encoded = typeof btoa === 'function'
    ? btoa(`x-access-token:${token}`)
    : Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

/** "Bearer <token>", trimmed; an empty or whitespace value counts as no token. */
export function bearerToken(headerValue: string | null): string | undefined {
  const raw = (headerValue ?? '').replace(/^Bearer\s+/i, '').trim();
  return raw === '' ? undefined : raw;
}
