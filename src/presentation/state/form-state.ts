import type { FetchMode } from '../../domain/values/fetch-mode.ts';

/** The input screen's form: one field per control, all of it typed by hand. */
export interface FormState {
  readonly repoUrl: string;
  readonly branch: string;
  readonly chunkKb: string;
  readonly include: string;
  readonly exclude: string;
  readonly token: string;
  readonly showToken: boolean;
  /** Where the branch value came from, so the field can say so. */
  readonly branchSource: 'typed' | 'link' | null;
  readonly branchNote: string | null;
  /** Full fetch keeps script parity; text-only skips binaries and says so in the manifest. */
  readonly fetchMode: FetchMode;
}

export function initialForm(): FormState {
  return {
    repoUrl: '',
    branch: '',
    chunkKb: '150',
    include: '',
    exclude: '',
    token: '',
    showToken: false,
    branchSource: null,
    branchNote: null,
    fetchMode: 'full',
  };
}
