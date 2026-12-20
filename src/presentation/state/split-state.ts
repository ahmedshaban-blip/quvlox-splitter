import type { TreeNode } from '../../domain/entities/file-tree.ts';
import type { RepoFile } from '../../domain/entities/repo-file.ts';
import type { SelectionState } from '../../domain/services/selection-set.ts';
import type { SelectionView } from '../../domain/services/selection-view.ts';
import type { RunOutput } from '../../domain/entities/run-output.ts';
import type { TxtBuild, TxtNaming } from '../../domain/entities/txt-file.ts';
import type { RunProgress } from '../../domain/entities/run-progress.ts';
import type { FetchMode } from '../../domain/values/fetch-mode.ts';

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

/**
 * Three ways out of the select step: numbered parts, a zip of whole files, or one
 * merged .txt. The merged one downloads straight from the selection, with no run.
 */
export type RunMode = 'split' | 'zip' | 'merged';

export interface LogLine {
  readonly at: string;
  readonly text: string;
}

export interface RepoSummary {
  readonly slug: string;
  readonly branch: string;
  readonly commit: string;
  readonly filesScanned: number;
  readonly textFiles: number;
  readonly binaryFiles: number;
  readonly skippedFiles: number;
  readonly textBytes: number;
}

export interface SelectionTotals {
  readonly files: number;
  readonly bytes: number;
  readonly chars: number;
  readonly tokens: number;
  readonly parts: number;
  /** Characters in each predicted part, in order. */
  readonly sizes: readonly number[];
  readonly splitFiles: number;
  /** Parts if every text file were sent, for the comparison line. */
  readonly everythingParts: number;
}

export type SplitState =
  | { readonly status: 'idle'; readonly form: FormState; readonly error: string | null }
  | {
      readonly status: 'selecting';
      readonly form: FormState;
      readonly mode: RunMode;
      /** In one-file mode: convert every name to .txt, or keep the original. */
      readonly naming: TxtNaming;
      readonly repo: RepoSummary;
      readonly files: readonly RepoFile[];
      readonly tree: readonly TreeNode[];
      readonly selection: SelectionState;
      readonly view: SelectionView;
      readonly totals: SelectionTotals;
      readonly error: string | null;
    }
  | {
      readonly status: 'running';
      readonly form: FormState;
      readonly progress: RunProgress;
      readonly log: readonly LogLine[];
      readonly startedAt: number;
      readonly stageAt: number;
      readonly elapsedMs: number;
    }
  | {
      readonly status: 'done';
      readonly form: FormState;
      readonly mode: 'split';
      readonly result: RunOutput;
      readonly zip: Uint8Array;
      readonly manifestHash: string;
      readonly elapsedMs: number;
    }
  | {
      readonly status: 'done';
      readonly form: FormState;
      readonly mode: 'zip';
      readonly txt: TxtBuild;
      readonly zip: Uint8Array;
      readonly manifestHash: string;
      readonly elapsedMs: number;
    }
  | { readonly status: 'failed'; readonly form: FormState; readonly error: string };

/** The select step's slice of the state. */
export type SelectState = Extract<SplitState, { status: 'selecting' }>;
export type SplitDone = Extract<SplitState, { status: 'done'; mode: 'split' }>;
export type TxtDone = Extract<SplitState, { status: 'done'; mode: 'zip' }>;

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

export function initialState(): SplitState {
  return { status: 'idle', form: initialForm(), error: null };
}
