import { sameDraft, type PropertyPageDraft } from '@smartapp/core';
import { temporal } from 'zundo';
import { createStore } from 'zustand';

// Ported whole from the food app's editor store (D100): Undo keeps 50 steps, and a run of typing
// or a colour drag in one field is one step. Only the draft goes into the history; the server data
// stays in TanStack Query.
export const HISTORY_STEPS = 50;
export const MERGE_MS = 1500;

interface DraftState {
  draft: PropertyPageDraft;
}

export function createEditorStore(initial: PropertyPageDraft) {
  const store = createStore<DraftState>()(
    temporal(() => ({ draft: initial }), {
      limit: HISTORY_STEPS,
      equality: (past, current) => sameDraft(past.draft, current.draft),
    }),
  );
  // The field and time of the last change, outside the history so Undo never brings them back.
  let lastKey: string | null = null;
  let lastAt = 0;

  return {
    store,
    /** Changes the draft; a change with the same key soon after the last one joins its Undo step. */
    change(
      update: (draft: PropertyPageDraft) => PropertyPageDraft,
      key: string | null,
      at: number,
    ) {
      const current = store.getState().draft;
      const next = update(current);
      if (sameDraft(next, current)) return;
      const merge = key !== null && key === lastKey && at - lastAt < MERGE_MS;
      lastKey = key;
      lastAt = at;
      const history = store.temporal.getState();
      // A merged change keeps the step its run started with; that first change already cleared Redo.
      if (merge) history.pause();
      store.setState({ draft: next });
      if (merge) history.resume();
    },
    undo() {
      lastKey = null;
      store.temporal.getState().undo();
    },
    redo() {
      lastKey = null;
      store.temporal.getState().redo();
    },
    /** A fresh draft from the server (Discard, Load the newer one): the history starts again. */
    reset(draft: PropertyPageDraft) {
      lastKey = null;
      const history = store.temporal.getState();
      history.pause();
      store.setState({ draft });
      history.resume();
      history.clear();
    },
  };
}

export type EditorStore = ReturnType<typeof createEditorStore>;
