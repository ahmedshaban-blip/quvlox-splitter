export class RepoAccessError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'RepoAccessError';
    this.status = status;
  }
}

export function describeStatus(status: number, hasToken: boolean): string {
  if (status === 404) return 'Repository or branch not found. Check the URL and branch name.';
  if (status === 401) return hasToken ? 'GitHub rejected the token.' : 'This repository is private. Add a token.';
  if (status === 403) return hasToken ? 'GitHub refused the request for this token.' : 'GitHub refused the request.';
  if (status === 429) return 'GitHub is rate limiting. Try again in a minute.';
  return `GitHub returned ${status}.`;
}
