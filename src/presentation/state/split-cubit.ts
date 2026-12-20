import type { TreeNode } from '../../domain/entities/file-tree.ts';
import type { TxtNaming } from '../../domain/entities/txt-file.ts';
import type { FilterId } from '../../domain/services/selection-filters.ts';
import type { FormState } from './form-state.ts';
import type { RunMode } from './select-state.ts';
import type { SplitState } from './split-state.ts';
import { StateStore } from './state-store.ts';
import { newSession } from './run-session.ts';
import { runControl } from './run-control.ts';
import { formActions } from './form-actions.ts';
import { selectActions } from './select-actions.ts';
import { runActions } from './run-actions.ts';
import { sessionActions } from './session-actions.ts';
import { downloadActions } from './download-actions.ts';

/**
 * The app's one state object, assembled from the module that owns each job.
 * Every method here is that module's, so a screen calls the cubit without
 * knowing which module answers it.
 */
export class SplitCubit {
  private store = new StateStore();
  private session = newSession();
  private control = runControl(this.store);
  private form = formActions(this.store);
  private select = selectActions(this.store, this.session);
  private runner = runActions(this.store, this.session, this.control);
  private lifecycle = sessionActions(this.store, this.session, this.control);
  private files = downloadActions(this.store, this.session);

  getState = (): SplitState => this.store.getState();
  subscribe = this.store.subscribe;

  updateForm = (patch: Partial<FormState>): void => this.form.updateForm(patch);
  start = (): Promise<void> => this.runner.start();
  run = (): Promise<void> => this.runner.run();
  cancel = (): void => this.lifecycle.cancel();
  reset = (): void => this.lifecycle.reset();
  back = (): void => this.lifecycle.back();
  again = (): void => this.select.again();

  toggleFilter = (id: FilterId): void => this.select.toggleFilter(id);
  toggleNode = (node: TreeNode): void => this.select.toggleNode(node);
  selectPaths = (paths: readonly string[], value: boolean): void => this.select.selectPaths(paths, value);
  selectAll = (): void => this.select.selectAll();
  selectNone = (): void => this.select.selectNone();
  setChunk = (chunkKb: string): void => this.select.setChunk(chunkKb);
  setMode = (mode: RunMode): void => this.select.setMode(mode);
  setNaming = (naming: TxtNaming): void => this.select.setNaming(naming);

  downloadMerged = (): Promise<void> => this.files.downloadMerged();
  downloadFile = (path: string): void => this.files.downloadFile(path);
}
