import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBlocker } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeftIcon, EyeIcon, ListIcon, PaletteIcon, RocketIcon } from 'lucide-react';
import {
  readErrorDetails,
  sameDraft,
  withPartSection,
  type EditorPart,
  type PageEditorView,
  type PropertyPageDraft,
} from '@smartapp/core';
import { Dialog, DialogContent, DialogTitle } from '@smartapp/ui/components/dialog';
import { BottomDock } from '@smartapp/ui/compositions/bottom-dock';
import { DockedSheet, type DockedSnap } from '@smartapp/ui/compositions/docked-sheet';
import { ErrorState } from '@smartapp/ui/compositions/error-state';
import { GoLiveCard } from '@smartapp/ui/compositions/go-live-card';
import { LoadingState } from '@smartapp/ui/compositions/loading-state';
import { LeaveGuardDialog } from '@smartapp/ui/compositions/save-bar';
import type { AsyncButtonState } from '@smartapp/ui/compositions/async-button';
import { useFormFactor } from '@smartapp/ui/hooks/use-form-factor';
import { copyText } from '@smartapp/ui/lib/copy-text';
import { cssVars } from '@smartapp/ui/lib/css-vars';
import { notify } from '@smartapp/ui/lib/notify';
import { publicPageUrl } from '@/app/public-url';
import {
  editorKeys,
  extractAppError,
  requireOwnerClient,
  unwrapResult,
  useActiveDataClient,
  useOwnerPropertyQuery,
  usePageEditorQuery,
} from '@/data';

import { ConflictDialog, DiscardDialog, PublishSheet, type PublishBlocker } from './editor-dialogs';
import { EditorTopBar } from './editor-top-bar';
import { PartPanel } from './part-panel';
import { partName } from './parts';
import { PartsList, type QuickStartStep } from './parts-list';
import { PreviewFrame, type PreviewDevice } from './preview-frame';
import { withDraftMedia, type SessionMedia } from './preview-media';
import { serverPageFrom, useEditorDraft, type ServerPage } from './use-editor-draft';

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

// Ctrl or ⌘ + Z and Shift + Z outside text boxes (which keep their own Undo); Escape closes a panel.
function useEditorKeys(undo: () => void, redo: () => void, close: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isTyping(event.target)) {
        close();
        return;
      }
      if (!(event.metaKey || event.ctrlKey) || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, close]);
}

function publishWarnings(draft: PropertyPageDraft): string[] {
  const out: string[] = [];
  if (draft.logo === null) out.push('No logo yet. Guests see your initials instead.');
  if (!draft.about?.trim()) out.push('Your About part is empty.');
  if (draft.faq.length === 0) out.push('No questions and answers yet.');
  return out;
}

/** Turns a publish error into something to fix, with the place to fix it. */
function blockerFrom(caught: unknown): PublishBlocker {
  const error = extractAppError(caught);
  const details = error.details ?? {};
  if ('blocker' in details && details.blocker === 'no_cover_photo') {
    return {
      id: 'no_cover_photo',
      text: 'Add a cover photo first. It is the first picture guests see.',
      fix: { label: 'Add photos', to: '/settings/property' },
    };
  }
  if (readErrorDetails(error).reason === 'slug_taken') {
    return {
      id: 'slug_taken',
      text: 'Another page already uses your web address. Pick a new one.',
      fix: { label: 'Change address', to: '/settings/property' },
    };
  }
  return { id: error.code, text: error.message, fix: null };
}

const DOCK_OFFSET =
  'calc(env(safe-area-inset-bottom, 0px) + var(--dock-height) + var(--dock-offset) * 2)';

function YourAppEditor({
  view,
  slug,
  propertyName,
  refetch,
}: {
  readonly view: PageEditorView;
  readonly slug: string;
  readonly propertyName: string;
  readonly refetch: () => Promise<ServerPage>;
}) {
  const formFactor = useFormFactor();
  const phone = formFactor === 'phone';
  const editor = useEditorDraft(serverPageFrom(view), refetch);
  const [selected, setSelected] = useState<EditorPart | null>(null);
  const [hovered, setHovered] = useState<EditorPart | null>(null);
  const [device, setDevice] = useState<PreviewDevice>('phone');
  const [guest, setGuest] = useState(false);
  const [sheet, setSheet] = useState<'list' | 'part' | null>(null);
  const [snap, setSnap] = useState<DockedSnap>(0.55);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishState, setPublishState] = useState<AsyncButtonState>('idle');
  const [serverBlocker, setServerBlocker] = useState<PublishBlocker | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [wentLive, setWentLive] = useState(false);
  const [sessionMedia, setSessionMedia] = useState<SessionMedia>(() => new Map());

  const blocker = useBlocker({
    shouldBlockFn: () => editor.dirty,
    enableBeforeUnload: false,
    withResolver: true,
  });

  const select = useCallback(
    (part: EditorPart) => {
      setSelected(part);
      if (phone) {
        setSheet('part');
        setSnap((current) => (current === 0.85 ? 0.55 : current));
      }
    },
    [phone],
  );
  const closePanel = useCallback(() => {
    if (sheet === 'part') setSheet('list');
    else if (sheet) setSheet(null);
    else setSelected(null);
  }, [sheet]);
  useEditorKeys(editor.undo, editor.redo, closePanel);

  const count = editor.changes.length;
  const neverPublished = editor.server.published === null;
  const canPublish =
    editor.status !== 'conflict' && editor.status !== 'offline' && (count > 0 || neverPublished);
  const liveUrl = neverPublished ? null : publicPageUrl(slug);
  const coverMissing = editor.draft.hero.cover === null && view.preview.photos.length === 0;
  const blockers: PublishBlocker[] = [
    ...(coverMissing
      ? [
          {
            id: 'no_cover_photo',
            text: 'Add a cover photo first. It is the first picture guests see.',
            fix: { label: 'Add photos', to: '/settings/property' },
          },
        ]
      : []),
    ...(serverBlocker && serverBlocker.id !== 'no_cover_photo' ? [serverBlocker] : []),
  ];

  const toggle = (part: EditorPart, on: boolean) =>
    editor.update((draft) => withPartSection(draft, part, on), `switch:${part}`);

  const publish = async () => {
    setPublishState('busy');
    setServerBlocker(null);
    try {
      await editor.publish();
      setPublishState('done');
      setPublishOpen(false);
      if (neverPublished) setWentLive(true);
      const url = publicPageUrl(slug);
      notify.success('Page published', {
        action: { label: 'View live', onClick: () => window.open(url, '_blank', 'noopener') },
      });
    } catch (caught: unknown) {
      setPublishState('idle');
      setServerBlocker(blockerFrom(caught));
    }
  };

  const discard = async () => {
    setDiscardOpen(false);
    try {
      await editor.discard();
      notify.success('Draft discarded');
    } catch {
      notify.error("Couldn't discard the draft. Try again.");
    }
  };

  const copyLink = () => {
    void copyText(publicPageUrl(slug)).then(() => notify.success('Link copied'));
  };

  const quickStart: QuickStartStep[] = [
    {
      id: 'logo',
      label: 'Add your logo',
      done: editor.draft.logo !== null,
      onClick: () => select('style'),
    },
    {
      id: 'style',
      label: 'Pick your colours',
      done: editor.server.published !== null || !sameDraft(editor.draft, view.draft),
      onClick: () => select('style'),
    },
    {
      id: 'publish',
      label: 'Publish your page',
      done: !neverPublished,
      onClick: () => setPublishOpen(true),
    },
  ];

  const list = (
    <PartsList
      draft={editor.draft}
      selected={selected}
      quickStart={quickStart}
      onSelect={select}
      onHover={setHovered}
      onToggle={toggle}
    />
  );
  const previewView = useMemo(
    () => withDraftMedia(view.preview, editor.draft, sessionMedia),
    // Only the pictures matter here; text changes travel as draft messages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.preview, editor.draft.logo, editor.draft.hero, editor.draft.look.banners, sessionMedia],
  );
  const logoSrc = previewView.page_media.logo?.url ?? null;
  const panel = selected ? (
    <PartPanel
      part={selected}
      draft={editor.draft}
      update={editor.update}
      view={previewView}
      logoSrc={logoSrc}
      onLogo={(photo) => setSessionMedia((current) => new Map(current).set(photo.file_id, photo))}
      undo={editor.undo}
    />
  ) : null;
  const preview = (
    <PreviewFrame
      slug={slug}
      device={phone ? 'phone' : device}
      view={previewView}
      draft={editor.draft}
      selected={selected}
      hovered={hovered}
      guest={guest}
      onSelect={select}
      bare={phone}
    />
  );

  return (
    <div data-slot="your-app" className="flex min-h-0 flex-1 flex-col">
      <EditorTopBar
        status={editor.status}
        count={count}
        canUndo={editor.canUndo}
        canRedo={editor.canRedo}
        onUndo={editor.undo}
        onRedo={editor.redo}
        device={device}
        onDevice={setDevice}
        guest={guest}
        onGuest={setGuest}
        compact={phone}
        liveUrl={liveUrl}
        onCopyLink={copyLink}
        canDiscard={
          editor.server.published !== null && !sameDraft(editor.draft, editor.server.published)
        }
        onDiscard={() => setDiscardOpen(true)}
        canPublish={canPublish}
        onPublish={() => setPublishOpen(true)}
      />

      {phone ? (
        <>
          <main
            data-slot="your-app-preview-area"
            className="min-h-0 flex-1 pb-(--preview-pad)"
            style={cssVars({
              '--preview-pad': sheet ? `calc(${snap * 100}dvh + ${DOCK_OFFSET})` : DOCK_OFFSET,
            })}
          >
            {preview}
          </main>
          <DockedSheet
            open={sheet !== null}
            onOpenChange={(open) => setSheet(open ? 'list' : null)}
            snap={snap}
            onSnapChange={setSnap}
            title={sheet === 'part' && selected ? partName(selected) : 'Parts of your page'}
            onBack={sheet === 'part' ? () => setSheet('list') : undefined}
            bottomOffset={DOCK_OFFSET}
          >
            {sheet === 'part' ? panel : list}
          </DockedSheet>
          {/* Above the docked sheet (z-50), so the sheet always sits between the page and the dock. */}
          <div className="relative z-60">
            <BottomDock
              label="Your Smart App"
              items={[
                {
                  id: 'parts',
                  label: 'Parts',
                  icon: <ListIcon />,
                  link: (
                    <button
                      type="button"
                      onClick={() => setSheet(sheet === 'list' ? null : 'list')}
                    />
                  ),
                  active: sheet === 'list',
                },
                {
                  id: 'style',
                  label: 'Style',
                  icon: <PaletteIcon />,
                  link: <button type="button" onClick={() => select('style')} />,
                  active: sheet === 'part' && selected === 'style',
                },
                {
                  id: 'guest',
                  label: guest ? 'Editing' : 'As guest',
                  icon: <EyeIcon />,
                  link: <button type="button" onClick={() => setGuest(!guest)} />,
                  active: guest,
                },
                {
                  id: 'publish',
                  label: count > 0 ? `Publish (${count})` : 'Publish',
                  icon: <RocketIcon />,
                  link: (
                    <button
                      type="button"
                      disabled={!canPublish}
                      onClick={() => setPublishOpen(true)}
                    />
                  ),
                  active: false,
                },
              ]}
            />
          </div>
        </>
      ) : (
        <div
          className={
            formFactor === 'desktop'
              ? 'grid min-h-0 flex-1 grid-cols-[20rem_minmax(0,1fr)_22rem]'
              : 'grid min-h-0 flex-1 grid-cols-[22rem_minmax(0,1fr)]'
          }
        >
          <aside
            aria-label="Parts of your page"
            className="min-h-0 overflow-y-auto border-e border-border bg-sidebar"
          >
            {formFactor === 'tablet' && selected ? (
              <div className="flex flex-col">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="press m-2 flex items-center gap-1 self-start rounded-lg px-3 py-2 text-sm text-primary-hover outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <ChevronLeftIcon aria-hidden="true" className="size-4" />
                  All parts
                </button>
                <h2 className="px-4 font-heading text-base font-semibold">{partName(selected)}</h2>
                {panel}
              </div>
            ) : (
              list
            )}
          </aside>
          <main className="min-h-0 p-4">{preview}</main>
          {formFactor === 'desktop' ? (
            <aside
              aria-label={selected ? partName(selected) : 'Pick a part'}
              className="min-h-0 overflow-y-auto border-s border-border bg-card"
            >
              {selected ? (
                <>
                  <h2 className="px-4 pt-4 font-heading text-base font-semibold">
                    {partName(selected)}
                  </h2>
                  {panel}
                </>
              ) : (
                <p className="p-4 text-sm text-muted-foreground">
                  Pick a part on the left or tap it on the preview to change it.
                </p>
              )}
            </aside>
          ) : null}
        </div>
      )}

      <PublishSheet
        open={publishOpen}
        onOpenChange={(open) => {
          setPublishOpen(open);
          if (!open) setServerBlocker(null);
        }}
        changes={editor.changes}
        blockers={blockers}
        warnings={publishWarnings(editor.draft)}
        state={publishState}
        onPublish={() => void publish()}
      />
      <DiscardDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        onDiscard={() => void discard()}
      />
      <ConflictDialog
        open={editor.status === 'conflict'}
        onLoadNewer={() => void editor.loadNewer()}
        onKeepMine={() => void editor.keepMine()}
      />
      <LeaveGuardDialog
        open={blocker.status === 'blocked'}
        onStay={() => blocker.reset?.()}
        onLeave={() => blocker.proceed?.()}
      />
      <Dialog open={wentLive} onOpenChange={setWentLive}>
        <DialogContent className="max-w-md p-0">
          <DialogTitle className="sr-only">{propertyName} is live</DialogTitle>
          <GoLiveCard
            propertyName={propertyName}
            url={publicPageUrl(slug)}
            celebrationKey={`live:${view.property_id}`}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Your Smart App (P5-5, D100): the owner's page, live, with every part one tap away. */
export function YourAppPage() {
  const editorQuery = usePageEditorQuery();
  const property = useOwnerPropertyQuery();
  const active = useActiveDataClient();
  const queryClient = useQueryClient();

  const refetch = useCallback(async (): Promise<ServerPage> => {
    const { source, session, accountId } = requireOwnerClient(active);
    const fresh = unwrapResult(await source.getPageEditor({ accountId }, session));
    queryClient.setQueryData(editorKeys.detail(accountId), fresh);
    return serverPageFrom(fresh);
  }, [active, queryClient]);

  if (editorQuery.isError || property.isError) {
    const caught = editorQuery.error ?? property.error;
    return (
      <div className="p-4">
        <ErrorState
          message={extractAppError(caught).message}
          onRetry={() => {
            void editorQuery.refetch();
            void property.refetch();
          }}
        />
      </div>
    );
  }
  if (!editorQuery.data || !property.data) {
    return <LoadingState label="Opening Your Smart App" />;
  }
  return (
    <YourAppEditor
      key={editorQuery.data.property_id}
      view={editorQuery.data}
      slug={property.data.property.slug}
      propertyName={property.data.property.name}
      refetch={refetch}
    />
  );
}
