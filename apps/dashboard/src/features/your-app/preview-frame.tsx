import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { RefreshCwIcon } from 'lucide-react';
import {
  EDITOR_CHANNEL,
  readPreviewMessage,
  tellPreview,
  type EditorPart,
  type EditorToPreviewMessage,
  type PropertyPageDraft,
  type PropertyView,
} from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { Skeleton } from '@smartapp/ui/components/skeleton';
import { cssVars } from '@smartapp/ui/lib/css-vars';
import { cn } from '@smartapp/ui/lib/utils';

import { storefrontOrigin } from '@/app/public-url';

export type PreviewDevice = 'phone' | 'laptop';

// The page is drawn at a real phone or laptop width, then scaled down to fit (food app T72).
const DEVICE_WIDTH: Record<PreviewDevice, number> = { phone: 390, laptop: 1280 };
// After 4 s the wait says why; after 8 s (60 s on a developer's computer) "Try again" shows.
const SLOW_AFTER_MS = 4_000;
const READY_TIMEOUT_MS = import.meta.env.DEV ? 60_000 : 8_000;

/** The preview page's address, keeping the demo clock so dates match the dashboard. */
export function previewUrl(slug: string, search: string): string {
  const clock = new URLSearchParams(search).get('clock');
  const query = clock ? `?${new URLSearchParams({ clock }).toString()}` : '';
  return `${storefrontOrigin()}/editor/${slug}${query}`;
}

function useBoxSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

export interface PreviewFrameProps {
  readonly slug: string;
  readonly device: PreviewDevice;
  /** The page as guests see it with the saved draft (getPageEditor's preview). */
  readonly view: PropertyView;
  readonly draft: PropertyPageDraft;
  readonly selected: EditorPart | null;
  readonly hovered: EditorPart | null;
  readonly guest: boolean;
  readonly onSelect: (part: EditorPart) => void;
  /** Phones: the page fills the space with no device border. */
  readonly bare?: boolean | undefined;
}

/**
 * The real property page in a frame, fed the draft over postMessage (P5-5). Only messages from the
 * storefront's origin and this frame are read, and each is checked with Zod.
 */
export function PreviewFrame({
  slug,
  device,
  view,
  draft,
  selected,
  hovered,
  guest,
  onSelect,
  bare = false,
}: PreviewFrameProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const box = useBoxSize(boxRef);
  // Goes up each time the page says it is ready (a reload included), so the page is sent again.
  const [session, setSession] = useState(0);
  const ready = session > 0;
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const origin = storefrontOrigin();
  const send = useCallback(
    (message: EditorToPreviewMessage) => {
      tellPreview(message, origin, frameRef.current?.contentWindow ?? null);
    },
    [origin],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const message = readPreviewMessage(event, origin, frameRef.current?.contentWindow);
      if (!message) return;
      if (message.type === 'ready') {
        setSession((n) => n + 1);
        setFailed(false);
      } else if (message.type === 'part-clicked') {
        onSelectRef.current(message.part);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [origin]);

  // A frame that never says it is ready shows Try again.
  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setFailed(true), READY_TIMEOUT_MS);
    const slowTimer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(slowTimer);
    };
  }, [ready, attempt]);

  useEffect(() => {
    if (session > 0) send({ channel: EDITOR_CHANNEL, type: 'view', view });
  }, [session, view, send]);
  useEffect(() => {
    if (session > 0) send({ channel: EDITOR_CHANNEL, type: 'draft', draft });
  }, [session, view, draft, send]);
  useEffect(() => {
    if (session > 0) send({ channel: EDITOR_CHANNEL, type: 'hover-part', part: hovered });
  }, [session, hovered, send]);
  useEffect(() => {
    if (session > 0) send({ channel: EDITOR_CHANNEL, type: 'guest-view', on: guest });
  }, [session, guest, send]);

  const width = DEVICE_WIDTH[device];
  const scale = box.width > 0 ? Math.min(1, box.width / width) : 1;
  const height = box.height > 0 ? Math.round(box.height / scale) : 0;

  // Sent again when the frame changes size (the phone sheet moving), so the part stays in view.
  useEffect(() => {
    if (session > 0) send({ channel: EDITOR_CHANNEL, type: 'select-part', part: selected });
  }, [session, selected, send, height, width]);

  const retry = () => {
    setSession(0);
    setFailed(false);
    setSlow(false);
    setAttempt((n) => n + 1);
  };

  return (
    <div
      ref={boxRef}
      data-slot="editor-preview-box"
      className="relative flex size-full min-h-0 justify-center"
    >
      {box.width > 0 ? (
        <div
          className={cn(
            'relative h-(--box-h) w-(--box-w) shrink-0 overflow-hidden bg-background',
            !bare && 'rounded-2xl border border-border shadow-lg',
          )}
          style={cssVars({ '--box-w': `${width * scale}px`, '--box-h': `${box.height}px` })}
        >
          <iframe
            key={attempt}
            ref={frameRef}
            src={previewUrl(slug, window.location.search)}
            title="Preview of your page"
            className="h-(--frame-h) w-(--frame-w) origin-top-left scale-(--frame-scale) border-0"
            style={cssVars({
              '--frame-w': `${width}px`,
              '--frame-h': `${height}px`,
              '--frame-scale': scale,
            })}
          />
          {!ready ? (
            <div
              className="absolute inset-0 flex flex-col gap-4 bg-background p-4"
              aria-busy="true"
            >
              {failed ? (
                <div className="m-auto flex flex-col items-center gap-3 text-center" role="alert">
                  <p className="text-sm font-medium text-foreground">
                    The preview didn&apos;t open. Your changes are still saved.
                  </p>
                  <Button variant="outline" className="min-h-11 md:min-h-9" onClick={retry}>
                    <RefreshCwIcon aria-hidden="true" />
                    Try again
                  </Button>
                </div>
              ) : (
                <>
                  <span className="sr-only" role="status">
                    Opening the preview
                  </span>
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-10 rounded-full" />
                    <Skeleton className="h-5 w-40" />
                  </div>
                  <Skeleton className="aspect-video w-full rounded-2xl" />
                  <Skeleton className="h-40 w-full rounded-2xl" />
                  {slow ? (
                    <p className="text-center text-sm text-muted-foreground">
                      The preview is taking longer than usual. It loads your real page, so a slow
                      connection shows here first.
                    </p>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
