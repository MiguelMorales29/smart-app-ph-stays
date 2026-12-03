import { createElement } from 'react';
import type { EditorPart, PropertyPageDraft } from '@smartapp/core';
import { Input } from '@smartapp/ui/components/input';
import { Label } from '@smartapp/ui/components/label';
import { Textarea } from '@smartapp/ui/components/textarea';

import { PART_ICONS, partName, partSummary } from './parts';

export type DraftUpdate = (
  fn: (draft: PropertyPageDraft) => PropertyPageDraft,
  key?: string,
) => void;

const TAGLINE_MAX = 80;
const ABOUT_MAX = 600;

/**
 * One part's panel. P5-5 ships the engine with the words every page needs (tagline, about); the
 * full panels for every part come in P5-6a (look) and P5-6b (content).
 */
export function PartPanel({
  part,
  draft,
  update,
}: {
  readonly part: EditorPart;
  readonly draft: PropertyPageDraft;
  readonly update: DraftUpdate;
}) {
  if (part === 'style') {
    const value = draft.tagline ?? '';
    return (
      <div className="flex flex-col gap-2 p-4" data-slot="part-panel">
        <Label htmlFor="your-app-tagline">Tagline</Label>
        <Input
          id="your-app-tagline"
          value={value}
          maxLength={TAGLINE_MAX}
          placeholder="Your weekend above the clouds"
          onChange={(event) => {
            const next = event.target.value;
            update(
              (current) => ({ ...current, tagline: next.length > 0 ? next : null }),
              'tagline',
            );
          }}
        />
        <p className="text-sm text-muted-foreground">
          One line under your name, at the top of your page. {value.length}/{TAGLINE_MAX}
        </p>
        <p className="text-sm text-muted-foreground">
          Your logo and colours can be changed here in the next update.
        </p>
      </div>
    );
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
