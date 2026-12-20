import type { TreeNode } from '../../domain/entities/file-tree.ts';
import type { RepoFile } from '../../domain/entities/repo-file.ts';
import type { SelectionState } from '../../domain/services/selection-set.ts';
import type { SelectionView } from '../../domain/services/selection-view.ts';
import type { TxtNaming } from '../../domain/entities/txt-file.ts';
import type { FormState } from './form-state.ts';

/**
 * Three ways out of the select step: numbered parts, a zip of whole files, or one
 * merged .txt. The merged one downloads straight from the selection, with no run.
 */
export type RunMode = 'split' | 'zip' | 'merged';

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

/** The select screen: the fetched repository, what is ticked, and what that would produce. */
export type SelectScreenState = {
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
};
