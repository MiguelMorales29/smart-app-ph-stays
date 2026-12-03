import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getPageChangesList,
  readErrorDetails,
  sameDraft,
  type PageChangeItem,
  type PageEditorView,
  type PropertyPageDraft,
} from '@smartapp/core';
import { useStore } from 'zustand';

import { useOfflineSave } from '@/app/save-state';
import {
  extractAppError,
  useDiscardPageDraftMutation,
  usePublishPageMutation,
  useSavePageDraftMutation,
} from '@/data';

import { createEditorStore } from './editor-store';

// The draft saves itself 0.8 s after the last change and tries again every 5 s after a failed save;
// a save from an older draft_rev stops and asks (P5-5, ported from the food app's E1 to E5).
export const SAVE_DELAY_MS = 800;
export const RETRY_MS = 5000;

export type SaveStatus = 'live' | 'draft' | 'saving' | 'offline' | 'failed' | 'conflict';

type Phase = 'idle' | 'saving' | 'failed' | 'conflict';

/** What the editor knows the server holds: the saved draft, what is live and the version numbers. */
export interface ServerPage {
  readonly propertyId: string;
  readonly draft: PropertyPageDraft;
  readonly published: PropertyPageDraft | null;
  readonly draftRev: number;
  readonly version: number;
}

export function serverPageFrom(view: PageEditorView): ServerPage {
  return {
    propertyId: view.property_id,
    draft: view.draft,
    published: view.published,
    draftRev: view.draft_rev,
    version: view.version,
  };
}

/** True when a save or publish failed because the page changed in another tab or phone. */
export function isChangedElsewhere(caught: unknown): boolean {
  const error = extractAppError(caught);
  return error.code === 'invalid_move' && readErrorDetails(error).reason === 'changed_elsewhere';
}

export interface EditorDraft {
  readonly draft: PropertyPageDraft;
  readonly server: ServerPage;
  readonly changes: readonly PageChangeItem[];
  readonly status: SaveStatus;
  readonly dirty: boolean;
  readonly update: (fn: (draft: PropertyPageDraft) => PropertyPageDraft, key?: string) => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** Saves what is left, then makes the draft live. Throws the app error on failure. */
  readonly publish: () => Promise<void>;
  readonly discard: () => Promise<void>;
  readonly loadNewer: () => Promise<void>;
  readonly keepMine: () => Promise<void>;
}

export function useEditorDraft(
  initial: ServerPage,
  refetch: () => Promise<ServerPage>,
): EditorDraft {
  const [editor] = useState(() => createEditorStore(initial.draft));
  const { store } = editor;
  const draft = useStore(store, (state) => state.draft);
  const canUndo = useStore(store.temporal, (state) => state.pastStates.length > 0);
  const canRedo = useStore(store.temporal, (state) => state.futureStates.length > 0);
  const [server, setServer] = useState(initial);
  const [phase, setPhase] = useState<Phase>('idle');
  const { offline } = useOfflineSave();
  const { mutateAsync: saveDraft } = useSavePageDraftMutation();
  const { mutateAsync: publishDraft } = usePublishPageMutation();
  const { mutateAsync: discardDraft } = useDiscardPageDraftMutation();

  // The latest values for the async steps below, which outlive a render.
  const draftRef = useRef(draft);
  const serverRef = useRef(server);
  const inFlight = useRef<Promise<ServerPage> | null>(null);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const takeServer = useCallback((next: ServerPage) => {
    serverRef.current = next;
    setServer(next);
  }, []);

  const persist = useCallback(async (): Promise<ServerPage> => {
    if (inFlight.current) await inFlight.current.catch(() => null);
    const current = draftRef.current;
    const saved = serverRef.current;
    if (sameDraft(current, saved.draft)) return saved;
    setPhase('saving');
    const run = saveDraft({
      propertyId: saved.propertyId,
      draft: current,
      expectedDraftRev: saved.draftRev,
    }).then((result) => ({ ...serverRef.current, draft: current, draftRev: result.draft_rev }));
    inFlight.current = run;
    try {
      const next = await run;
      takeServer(next);
      return next;
    } finally {
      inFlight.current = null;
    }
  }, [saveDraft, takeServer]);

  const autosave = useCallback(async () => {
    try {
      await persist();
      setPhase('idle');
    } catch (caught: unknown) {
      setPhase(isChangedElsewhere(caught) ? 'conflict' : 'failed');
    }
  }, [persist]);

  const dirty = !sameDraft(draft, server.draft);

  // Save a moment after the last change; after a failed save, try again a little later.
  useEffect(() => {
    if (!dirty || offline || phase === 'conflict' || phase === 'saving') return;
    const timer = window.setTimeout(
      () => void autosave(),
      phase === 'failed' ? RETRY_MS : SAVE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [dirty, offline, phase, draft, autosave]);

  // Closing the tab with a change not saved yet asks first.
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  const changes = useMemo(
    () => getPageChangesList(server.published, draft),
    [server.published, draft],
  );

  let status: SaveStatus;
  if (phase === 'conflict') status = 'conflict';
  else if (offline) status = 'offline';
  else if (phase === 'failed') status = 'failed';
  else if (phase === 'saving' || dirty) status = 'saving';
  else status = changes.length === 0 && server.published !== null ? 'live' : 'draft';

  const update = useCallback(
    (fn: (current: PropertyPageDraft) => PropertyPageDraft, key?: string) =>
      editor.change(fn, key ?? null, Date.now()),
    [editor],
  );

  const publish = useCallback(async () => {
    const saved = await persist();
    await publishDraft({ propertyId: saved.propertyId, expectedVersion: saved.version });
    takeServer(await refetch());
    setPhase('idle');
  }, [persist, publishDraft, refetch, takeServer]);

  const discard = useCallback(async () => {
    if (inFlight.current) await inFlight.current.catch(() => null);
    await discardDraft({ propertyId: serverRef.current.propertyId });
    const fresh = await refetch();
    takeServer(fresh);
    editor.reset(fresh.draft);
    setPhase('idle');
  }, [discardDraft, editor, refetch, takeServer]);

  const loadNewer = useCallback(async () => {
    const fresh = await refetch();
    takeServer(fresh);
    editor.reset(fresh.draft);
    setPhase('idle');
  }, [editor, refetch, takeServer]);

  // Keep mine: take the newer draft_rev, and the next save writes this draft over it.
  const keepMine = useCallback(async () => {
    takeServer(await refetch());
    setPhase('idle');
  }, [refetch, takeServer]);

  return {
    draft,
    server,
    changes,
    status,
    dirty,
    update,
    undo: useCallback(() => editor.undo(), [editor]),
    redo: useCallback(() => editor.redo(), [editor]),
    canUndo,
    canRedo,
    publish,
    discard,
    loadNewer,
    keepMine,
  };
}
