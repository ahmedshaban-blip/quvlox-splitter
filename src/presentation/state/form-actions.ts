import { resolveBranchFromLink } from './link-branch.ts';
import type { FormState } from './form-state.ts';
import type { StateStore } from './state-store.ts';

/** The input form's edits, including the /tree/ link that can name a branch. */
export function formActions(store: StateStore) {
  let linkTimer: ReturnType<typeof setTimeout> | null = null;

  /** A /tree/ link names a branch only if the repo agrees; check the ladder. */
  function scheduleLinkResolve(repoUrl: string): void {
    if (linkTimer) clearTimeout(linkTimer);
    linkTimer = setTimeout(() => void resolveFromLink(repoUrl), 500);
  }

  async function resolveFromLink(repoUrl: string): Promise<void> {
    const opening = store.getState();
    if (opening.status !== 'idle') return;
    const resolved = await resolveBranchFromLink(repoUrl, opening.form.token.trim() || undefined);
    if (resolved === null) return;
    const state = store.getState();
    if (state.status !== 'idle' || state.form.repoUrl !== repoUrl) return;
    store.set({
      status: 'idle',
      form: { ...state.form, branch: resolved.branch, branchSource: resolved.source, branchNote: resolved.note },
      error: null,
    });
  }

  function updateForm(patch: Partial<FormState>): void {
    const state = store.getState();
    if (state.status !== 'idle' && state.status !== 'failed') return;
    const next = { ...state.form, ...patch };
    if (patch.branch !== undefined) {
      next.branchSource = 'typed';
      next.branchNote = null;
    }
    store.set({ status: 'idle', form: next, error: null });
    if (patch.repoUrl !== undefined) scheduleLinkResolve(next.repoUrl);
  }

  return { updateForm };
}
