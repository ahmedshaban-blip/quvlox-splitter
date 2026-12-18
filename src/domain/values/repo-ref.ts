const NAME = /^[A-Za-z0-9_.-]+$/;

/** A GitHub repository at one branch. Branch "HEAD" means the default branch. */
export class RepoRef {
  readonly owner: string;
  readonly name: string;
  readonly branch: string;

  private constructor(owner: string, name: string, branch: string) {
    this.owner = owner;
    this.name = name;
    this.branch = branch;
  }

  static of(owner: string, name: string, branch = 'HEAD'): RepoRef {
    if (!NAME.test(owner)) throw new Error(`invalid repository owner: ${owner}`);
    if (!NAME.test(name)) throw new Error(`invalid repository name: ${name}`);
    if (branch.trim() === '') throw new Error('branch must not be empty');
    if (branch.includes('..') || /[\s~^:?*[\\]/.test(branch)) throw new Error(`invalid branch: ${branch}`);
    return new RepoRef(owner, name, branch);
  }

  get slug(): string {
    return `${this.owner}/${this.name}`;
  }

  withBranch(branch: string): RepoRef {
    return RepoRef.of(this.owner, this.name, branch);
  }

  get codeloadPath(): string {
    return `${this.owner}/${this.name}/tar.gz/${encodeURIComponent(this.branch)}`;
  }
}
