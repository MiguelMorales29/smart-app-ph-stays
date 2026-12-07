import { Suspense, lazy } from 'react';
import type { EditorPart, PropertyPageDraft, PropertyView, PublicPagePhoto } from '@smartapp/core';
import { Skeleton } from '@smartapp/ui/components/skeleton';

// Each group of panels is its own chunk, so opening Your Smart App loads only the list and preview;
// the style designer's colour library comes with the Style panel (budget, P5-7).
const StylePanel = lazy(() => import('./style-panel').then((m) => ({ default: m.StylePanel })));
const FontsPanel = lazy(() => import('./look-panels').then((m) => ({ default: m.FontsPanel })));
const InstallPanel = lazy(() => import('./look-panels').then((m) => ({ default: m.InstallPanel })));
const HeroPanel = lazy(() => import('./look-panels').then((m) => ({ default: m.HeroPanel })));
const content = () => import('./content-panels');
const BannersPanel = lazy(() => content().then((m) => ({ default: m.BannersPanel })));
const AnnouncementPanel = lazy(() => content().then((m) => ({ default: m.AnnouncementPanel })));
const AboutPanel = lazy(() => content().then((m) => ({ default: m.AboutPanel })));
const UnitsPanel = lazy(() => content().then((m) => ({ default: m.UnitsPanel })));
const HighlightsPanel = lazy(() => content().then((m) => ({ default: m.HighlightsPanel })));
const OwnedPanel = lazy(() => content().then((m) => ({ default: m.OwnedPanel })));
const FaqPanel = lazy(() => content().then((m) => ({ default: m.FaqPanel })));
const SeoPanel = lazy(() => content().then((m) => ({ default: m.SeoPanel })));

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-4" aria-busy="true">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export type DraftUpdate = (
  fn: (draft: PropertyPageDraft) => PropertyPageDraft,
  key?: string,
) => void;

export interface PartPanelProps {
  readonly part: EditorPart;
  readonly draft: PropertyPageDraft;
  readonly update: DraftUpdate;
  /** The page as guests see it with the draft's pictures (for photos and names). */
  readonly view: PropertyView;
  readonly logoSrc: string | null;
  readonly onLogo: (photo: PublicPagePhoto) => void;
  /** Undo the last change (remove toasts offer it). */
  readonly undo: () => void;
}

/** One part's panel: look parts (P5-6a) and content parts (P5-6b). Every change goes through the store. */
export function PartPanel(props: PartPanelProps) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <PanelFor {...props} />
    </Suspense>
  );
}

function PanelFor({ part, draft, update, view, logoSrc, onLogo, undo }: PartPanelProps) {
  const shared = { draft, update, view, undo, onMedia: onLogo };
  switch (part) {
    case 'style':
      return (
        <StylePanel
          draft={draft}
          update={update}
          logoSrc={logoSrc}
          onLogo={onLogo}
          propertyName={view.property.name}
        />
      );
    case 'fonts':
      return <FontsPanel draft={draft} update={update} propertyName={view.property.name} />;
    case 'install':
      return <InstallPanel draft={draft} update={update} logoSrc={logoSrc} />;
    case 'hero':
      return <HeroPanel draft={draft} update={update} view={view} />;
    case 'banners':
      return <BannersPanel {...shared} />;
    case 'announcement':
      return <AnnouncementPanel {...shared} />;
    case 'about':
      return <AboutPanel {...shared} />;
    case 'units':
      return <UnitsPanel {...shared} />;
    case 'highlights':
      return <HighlightsPanel {...shared} />;
    case 'rules':
    case 'location':
    case 'times':
      return <OwnedPanel {...shared} part={part} />;
    case 'faq':
      return <FaqPanel {...shared} />;
    case 'seo':
      return <SeoPanel {...shared} />;
  }
}
