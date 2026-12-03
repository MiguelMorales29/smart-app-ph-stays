'use client';

import {
  EDITOR_CHANNEL,
  editorPartSchema,
  readEditorMessage,
  tellEditor,
  type CalendarDate,
  type EditorPart,
  type PropertyView,
} from '@smartapp/core';
import { Skeleton } from '@smartapp/ui/components/skeleton';
import { PropertyTheme } from '@smartapp/ui/compositions/property-theme';
import { cn } from '@smartapp/ui/lib/utils';
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

import { PropertyFrame } from '@/components/frames/PropertyFrame';
import { PropertyPageView } from '@/features/property/components/PropertyPageView';
import {
  buildUnitDisplayCards,
  orderUnitsForProperty,
  resolvePropertyNavItems,
  resolvePropertySections,
  toUnitChooserOptions,
} from '@/features/property/property-rules';

/** Who may frame this page and send it a draft (set at build time from the env, P5-5). */
const EDITOR_ORIGINS = (process.env.NEXT_PUBLIC_EDITOR_ORIGINS ?? '').split(' ').filter(Boolean);

function partOf(target: EventTarget | null): EditorPart | null {
  if (!(target instanceof Element)) return null;
  const parsed = editorPartSchema.safeParse(
    target.closest('[data-editor-part]')?.getAttribute('data-editor-part'),
  );
  return parsed.success ? parsed.data : null;
}

function PreviewSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col gap-4 p-4" aria-busy="true">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <Skeleton className="h-5 w-40" />
      </div>
      <Skeleton className="aspect-video w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );
}

/**
 * Your Smart App preview (P5-5): the real property page, fed the owner's draft over postMessage.
 * Only messages from the dashboard origins and the framing window are read, each checked with Zod.
 * A tap picks a part; a second tap on the picked part follows its link. "Preview as a guest" hides
 * the outlines and lets every tap through.
 */
export function PreviewApp({ today }: { readonly today: CalendarDate }) {
  const [view, setView] = useState<PropertyView | null>(null);
  const [selected, setSelected] = useState<EditorPart | null>(null);
  const [hovered, setHovered] = useState<EditorPart | null>(null);
  const [guest, setGuest] = useState(false);
  const [banner, setBanner] = useState<{ index: number; at: number } | undefined>(undefined);
  const parentOrigin = useRef<string | null>(null);

  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (event: MessageEvent) => {
      const message = readEditorMessage(event, EDITOR_ORIGINS, window.parent);
      if (!message) return;
      parentOrigin.current = event.origin;
      switch (message.type) {
        case 'view':
          setView(message.view);
          break;
        case 'draft':
          setView((current) =>
            current ? { ...current, page: { ...current.page, published: message.draft } } : current,
          );
          break;
        case 'select-part':
          setSelected(message.part);
          if (message.part) {
            // Scroll only this page: scrollIntoView would also scroll the editor around the frame.
            const target = document.querySelector(`[data-editor-part="${message.part}"]`);
            if (target) {
              const rect = target.getBoundingClientRect();
              const top =
                window.scrollY + rect.top - Math.max(16, (window.innerHeight - rect.height) / 2);
              window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
            }
          }
          break;
        case 'hover-part':
          setHovered(message.part);
          break;
        case 'guest-view':
          setGuest(message.on);
          break;
        case 'banner':
          setBanner({ index: message.index, at: Date.now() });
          break;
        default:
          break;
      }
    };
    window.addEventListener('message', onMessage);
    // Tell every allowed dashboard the frame is ready; only the real parent window reads it.
    for (const origin of EDITOR_ORIGINS) {
      tellEditor({ channel: EDITOR_CHANNEL, type: 'ready' }, origin, window.parent, window);
    }
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const onClickCapture = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (guest) return;
      const part = partOf(event.target);
      if (!part || part === selected) return;
      // The first tap picks the part; links and buttons inside it wait for the second tap.
      event.preventDefault();
      event.stopPropagation();
      setSelected(part);
      const origin = parentOrigin.current;
      if (origin) {
        tellEditor(
          { channel: EDITOR_CHANNEL, type: 'part-clicked', part },
          origin,
          window.parent,
          window,
        );
      }
    },
    [guest, selected],
  );

  const wrap = useCallback(
    (part: EditorPart, node: ReactNode) => (
      <div
        data-editor-part={part}
        className={cn(
          'relative scroll-mt-24 rounded-2xl outline-offset-4 transition-[outline-color] duration-fast',
          !guest && 'cursor-pointer',
          !guest && part === selected && 'outline-2 outline-ring',
          !guest &&
            part !== selected &&
            part === hovered &&
            'outline-2 outline-ring/50 outline-dashed',
        )}
      >
        {node}
      </div>
    ),
    [guest, selected, hovered],
  );

  const published = view?.page.published;
  if (!view || !published) return <PreviewSkeleton />;

  const visibility = resolvePropertySections(view, today);
  const navItems = resolvePropertyNavItems(visibility);
  const cards = buildUnitDisplayCards(
    orderUnitsForProperty(view.units, published.units),
    view.amenities,
    published.highlights,
  );
  const { look } = published;

  return (
    <PropertyTheme
      brandColor={look.brandColor}
      pageColor={look.pageColor}
      cardColor={look.cardColor}
      accentColor={look.accentColor}
      fontPair={look.fontPair}
      logoShape={look.logoShape}
      withPortals
    >
      <div data-slot="editor-preview" onClickCapture={onClickCapture}>
        <PropertyFrame
          propertyView={view}
          navItems={navItems}
          unitOptions={toUnitChooserOptions(cards)}
        >
          <PropertyPageView propertyView={view} today={today} wrap={wrap} showBanner={banner} />
        </PropertyFrame>
      </div>
    </PropertyTheme>
  );
}
