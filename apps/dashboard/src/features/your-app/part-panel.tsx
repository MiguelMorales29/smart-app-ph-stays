import { createElement } from 'react';
import type { EditorPart, PropertyPageDraft, PropertyView, PublicPagePhoto } from '@smartapp/core';
import { Label } from '@smartapp/ui/components/label';
import { Textarea } from '@smartapp/ui/components/textarea';

import { FontsPanel, HeroPanel, InstallPanel } from './look-panels';
import { PART_ICONS, partName, partSummary } from './parts';
import { StylePanel } from './style-panel';

export type DraftUpdate = (
  fn: (draft: PropertyPageDraft) => PropertyPageDraft,
  key?: string,
) => void;

const ABOUT_MAX = 600;

/**
 * One part's panel. P5-5 ships the engine with the words every page needs (tagline, about); the
 * full panels for every part come in P5-6a (look) and P5-6b (content).
 */
export interface PartPanelProps {
  readonly part: EditorPart;
  readonly draft: PropertyPageDraft;
  readonly update: DraftUpdate;
  /** The page as guests see it with the draft's pictures (for photos and names). */
  readonly view: PropertyView;
  readonly logoSrc: string | null;
  readonly onLogo: (photo: PublicPagePhoto) => void;
}

export function PartPanel({ part, draft, update, view, logoSrc, onLogo }: PartPanelProps) {
  if (part === 'style') {
    return <StylePanel draft={draft} update={update} logoSrc={logoSrc} onLogo={onLogo} />;
  }
  if (part === 'fonts') {
    return <FontsPanel draft={draft} update={update} propertyName={view.property.name} />;
  }
  if (part === 'install') {
    return <InstallPanel draft={draft} update={update} logoSrc={logoSrc} />;
  }
  if (part === 'hero') {
    return <HeroPanel draft={draft} update={update} view={view} />;
  }
  if (part === 'about') {
    const value = draft.about ?? '';
    return (
      <div className="flex flex-col gap-2 p-4" data-slot="part-panel">
        <Label htmlFor="your-app-about">About your place</Label>
        <Textarea
          id="your-app-about"
          value={value}
          maxLength={ABOUT_MAX}
          rows={6}
          onChange={(event) => {
            const next = event.target.value;
            update((current) => ({ ...current, about: next.length > 0 ? next : null }), 'about');
          }}
        />
        <p className="text-sm text-muted-foreground">
          What makes a stay here special, in a few sentences. {value.length}/{ABOUT_MAX}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-3 p-4" data-slot="part-panel">
      <span
        aria-hidden="true"
        className="rounded-xl bg-muted p-2 text-muted-foreground [&_svg]:size-5"
      >
        {createElement(PART_ICONS[part])}
      </span>
      <p className="text-sm text-foreground">{partSummary(part, draft)}</p>
      <p className="text-sm text-muted-foreground">
        Changing {partName(part).toLowerCase()} here comes in the next update. For now, the settings
        pages still change it.
      </p>
    </div>
  );
}
