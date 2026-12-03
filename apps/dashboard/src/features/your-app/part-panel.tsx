import type { EditorPart, PropertyPageDraft, PropertyView, PublicPagePhoto } from '@smartapp/core';

import {
  AboutPanel,
  AnnouncementPanel,
  BannersPanel,
  FaqPanel,
  HighlightsPanel,
  OwnedPanel,
  SeoPanel,
  UnitsPanel,
} from './content-panels';
import { FontsPanel, HeroPanel, InstallPanel } from './look-panels';
import { StylePanel } from './style-panel';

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
export function PartPanel({ part, draft, update, view, logoSrc, onLogo, undo }: PartPanelProps) {
  const content = { draft, update, view, undo };
  switch (part) {
    case 'style':
      return <StylePanel draft={draft} update={update} logoSrc={logoSrc} onLogo={onLogo} />;
    case 'fonts':
      return <FontsPanel draft={draft} update={update} propertyName={view.property.name} />;
    case 'install':
      return <InstallPanel draft={draft} update={update} logoSrc={logoSrc} />;
    case 'hero':
      return <HeroPanel draft={draft} update={update} view={view} />;
    case 'banners':
      return <BannersPanel {...content} />;
    case 'announcement':
      return <AnnouncementPanel {...content} />;
    case 'about':
      return <AboutPanel {...content} />;
    case 'units':
      return <UnitsPanel {...content} />;
    case 'highlights':
      return <HighlightsPanel {...content} />;
    case 'rules':
    case 'location':
    case 'times':
      return <OwnedPanel {...content} part={part} />;
    case 'faq':
      return <FaqPanel {...content} />;
    case 'seo':
      return <SeoPanel {...content} />;
  }
}
