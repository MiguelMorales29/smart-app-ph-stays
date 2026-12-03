import { fixedClock, resolveDemoWorld, type PropertyPageDraft } from '@smartapp/core';
import { describe, expect, it } from 'vitest';

import { HISTORY_STEPS, MERGE_MS, createEditorStore } from './editor-store';

function demoDraft(): PropertyPageDraft {
  const world = resolveDemoWorld({ pack: 'marketing', clock: fixedClock('2026-12-10T02:00:00Z') });
  const page = world.property_pages[0];
  if (!page) throw new Error('The marketing pack has no page.');
  return page.draft;
}

const withTagline = (tagline: string) => (draft: PropertyPageDraft) => ({ ...draft, tagline });

describe('Your Smart App store (D100, ported from the food app)', () => {
  it('a run of typing in one field within 1.5 s is one Undo step', () => {
    const editor = createEditorStore(demoDraft());
    const start = editor.store.getState().draft.tagline;
    editor.change(withTagline('A'), 'tagline', 1000);
    editor.change(withTagline('Ab'), 'tagline', 1000 + MERGE_MS - 1);
    editor.change(withTagline('Abc'), 'tagline', 1000 + 2 * MERGE_MS - 2);
    expect(editor.store.temporal.getState().pastStates).toHaveLength(1);
    editor.undo();
    expect(editor.store.getState().draft.tagline).toBe(start);
    editor.redo();
    expect(editor.store.getState().draft.tagline).toBe('Abc');
  });

  it('a pause, or another field, starts a new step', () => {
    const editor = createEditorStore(demoDraft());
    editor.change(withTagline('A'), 'tagline', 0);
    editor.change(withTagline('AB'), 'tagline', MERGE_MS + 1);
    editor.change((draft) => ({ ...draft, about: 'New about' }), 'about', MERGE_MS + 2);
    expect(editor.store.temporal.getState().pastStates).toHaveLength(3);
  });

  it('keeps at most 50 steps, ignores changes that change nothing, and reset clears the history', () => {
    const editor = createEditorStore(demoDraft());
    for (let step = 0; step < HISTORY_STEPS + 10; step += 1) {
      editor.change(withTagline(`Step ${step}`), null, step);
    }
    expect(editor.store.temporal.getState().pastStates).toHaveLength(HISTORY_STEPS);
    editor.change(withTagline(`Step ${HISTORY_STEPS + 9}`), null, 999);
    expect(editor.store.temporal.getState().pastStates).toHaveLength(HISTORY_STEPS);

    const fresh = demoDraft();
    editor.reset(fresh);
    expect(editor.store.getState().draft).toEqual(fresh);
    expect(editor.store.temporal.getState().pastStates).toHaveLength(0);
    expect(editor.store.temporal.getState().futureStates).toHaveLength(0);
  });
});
