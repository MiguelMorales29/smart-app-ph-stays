import '@smartapp/ui/styles/property-fonts.css';

import { StarIcon } from 'lucide-react';
import {
  FONT_PAIRS,
  FONT_PAIR_NAMES,
  PALETTE_BLACK,
  PALETTE_WHITE,
  contrastRatio,
  oklchToHex,
  parseOklch,
  propertyPalette,
  type PropertyPageDraft,
  type PropertyView,
} from '@smartapp/core';
import { Input } from '@smartapp/ui/components/input';
import { Label } from '@smartapp/ui/components/label';
import { RowGroup, RowSwitch } from '@smartapp/ui/compositions/grouped-rows';
import { RadioCards } from '@smartapp/ui/compositions/radio-cards';
import { SegmentedControl } from '@smartapp/ui/compositions/segmented-control';
import { cssVars } from '@smartapp/ui/lib/css-vars';
import { fontPairVars } from '@smartapp/ui/lib/font-pairs';
import { cn } from '@smartapp/ui/lib/utils';

import type { DraftUpdate } from './part-panel';

const HOME_NAME_MAX = 12;
const WHITE = parseOklch(PALETTE_WHITE);
/** Plain white as a stored splash colour (the manifest needs a hex value). */
const WHITE_HEX = WHITE ? oklchToHex(WHITE).toUpperCase() : PALETTE_WHITE;
const HERO_MAX = 5;

/** The 10 font pairs, each shown in its own letters (P5-6a). */
export function FontsPanel({
  draft,
  update,
  propertyName,
}: {
  readonly draft: PropertyPageDraft;
  readonly update: DraftUpdate;
  readonly propertyName: string;
}) {
  return (
    <div className="flex flex-col gap-3 p-4" data-slot="part-panel">
      <RadioCards
        aria-label="Fonts"
        columns={2}
        value={draft.look.fontPair}
        onValueChange={(fontPair) =>
          update((d) => ({ ...d, look: { ...d.look, fontPair } }), 'fontPair')
        }
        options={FONT_PAIRS.map((pair) => ({
          value: pair,
          label: FONT_PAIR_NAMES[pair],
          description: (
            <span className="flex flex-col" style={cssVars(fontPairVars(pair))}>
              <span className="truncate font-heading text-lg text-foreground">{propertyName}</span>
              <span className="font-sans text-sm">Book your stay direct</span>
            </span>
          ),
        }))}
      />
    </div>
  );
}

/** Install look (P5-6a): home-screen name, splash colour with a contrast check, and what shows on it. */
export function InstallPanel({
  draft,
  update,
  logoSrc,
}: {
  readonly draft: PropertyPageDraft;
  readonly update: DraftUpdate;
  readonly logoSrc: string | null;
}) {
  const install = draft.install;
  const set = (patch: Partial<PropertyPageDraft['install']>, key: string) =>
    update((d) => ({ ...d, install: { ...d.install, ...patch } }), key);
  const palette = propertyPalette(draft.look);
  const splash = install.splashColor;
  const nameOnSplash =
    contrastRatio(splash, PALETTE_WHITE) > contrastRatio(splash, PALETTE_BLACK)
      ? PALETTE_WHITE
      : PALETTE_BLACK;
  const logoShows = contrastRatio(splash, draft.look.brandColor) >= 1.35 || logoSrc === null;

  return (
    <div className="flex flex-col gap-5 p-4" data-slot="part-panel">
      <div className="flex flex-col gap-2">
        <Label htmlFor="your-app-home-name">Name on the home screen</Label>
        <Input
          id="your-app-home-name"
          value={install.homeScreenName}
          maxLength={HOME_NAME_MAX}
          onChange={(event) => {
            const next = event.target.value;
            if (next.length > 0) set({ homeScreenName: next }, 'homeScreenName');
          }}
        />
        <p className="text-sm text-muted-foreground">
          Short enough to fit under the icon. {install.homeScreenName.length}/{HOME_NAME_MAX}
        </p>
        <div
          aria-hidden="true"
          data-slot="home-screen-mock"
          className="flex justify-center rounded-2xl bg-(--mock-bg) p-4"
          style={cssVars({ '--mock-bg': palette.property10 })}
        >
          <span className="flex w-20 flex-col items-center gap-1">
            <span
              className="flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-(--icon-bg)"
              style={cssVars({ '--icon-bg': palette.property60 })}
            >
              {logoSrc ? <img src={logoSrc} alt="" className="size-10 object-contain" /> : null}
            </span>
            <span
              className="w-full truncate text-center text-xs text-(--mock-fg)"
              style={cssVars({ '--mock-fg': palette.property10Foreground })}
            >
              {install.homeScreenName}
            </span>
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="your-app-splash">Opening screen colour</Label>
        <div className="flex items-center gap-2">
          {[
            ...new Set([
              draft.look.pageColor,
              draft.look.cardColor,
              draft.look.brandColor,
              WHITE_HEX,
            ]),
          ].map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Use ${hex}`}
              aria-pressed={hex.toUpperCase() === splash.toUpperCase()}
              onClick={() => set({ splashColor: hex.toUpperCase() }, 'splashColor')}
              className="press size-9 rounded-lg border border-border bg-(--sw)"
              style={cssVars({ '--sw': hex })}
            />
          ))}
          <input
            id="your-app-splash"
            type="color"
            value={splash.toLowerCase()}
            onChange={(event) =>
              set({ splashColor: event.target.value.toUpperCase() }, 'splashColor')
            }
            className="size-9 cursor-pointer rounded-lg border border-border"
          />
        </div>
        <div
          className="flex h-28 flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-(--splash)"
          style={cssVars({ '--splash': splash, '--splash-fg': nameOnSplash })}
          aria-hidden="true"
        >
          {logoSrc ? (
            <span
              className="flex size-12 items-center justify-center rounded-xl bg-(--tile)"
              style={cssVars({ '--tile': palette.property60 })}
            >
              <img src={logoSrc} alt="" className="size-9 object-contain" />
            </span>
          ) : null}
          {install.showName ? (
            <span className="text-sm font-semibold text-(--splash-fg)">
              {install.homeScreenName}
            </span>
          ) : null}
        </div>
        {logoShows ? null : (
          <p className="text-sm text-muted-foreground">
            Your logo sits on a light tile here, so it still shows on this colour.
          </p>
        )}
      </div>

      <RowGroup title="On the opening screen">
        <RowSwitch
          label="Fade into the page"
          checked={install.splashAnimation}
          onCheckedChange={(on) => set({ splashAnimation: on }, 'splashAnimation')}
        />
        <RowSwitch
          label="Show the name"
          checked={install.showName}
          onCheckedChange={(on) => set({ showName: on }, 'showName')}
        />
        <RowSwitch
          label="Show the tagline"
          checked={install.showTagline}
          onCheckedChange={(on) => set({ showTagline: on }, 'showTagline')}
        />
      </RowGroup>
      <p className="text-sm text-muted-foreground">
        Phones that installed earlier may keep the old icon.
      </p>
    </div>
  );
}

/** Hero photos (P5-6a): the cover and up to 5 more from the property's and units' photos. */
export function HeroPanel({
  draft,
  update,
  view,
}: {
  readonly draft: PropertyPageDraft;
  readonly update: DraftUpdate;
  readonly view: PropertyView;
}) {
  const photos = view.photos;
  const picked = draft.hero.photos;
  const cover = draft.hero.cover;
  const setHero = (hero: PropertyPageDraft['hero'], key: string) =>
    update((d) => ({ ...d, hero }), key);
  const toggle = (fileId: string) => {
    if (picked.includes(fileId)) {
      setHero(
        { cover: cover === fileId ? null : cover, photos: picked.filter((id) => id !== fileId) },
        'hero',
      );
    } else if (picked.length < HERO_MAX) {
      setHero({ cover: cover ?? fileId, photos: [...picked, fileId] }, 'hero');
    }
  };
  const mode: 'auto' | 'pick' = picked.length === 0 ? 'auto' : 'pick';

  return (
    <div className="flex flex-col gap-4 p-4" data-slot="part-panel">
      <SegmentedControl
        aria-label="Hero photos"
        value={mode}
        onValueChange={(next) => {
          if (next === 'auto') setHero({ cover: null, photos: [] }, 'hero');
          else if (picked.length === 0 && photos[0])
            setHero({ cover: photos[0].file_id, photos: [photos[0].file_id] }, 'hero');
        }}
        options={[
          { value: 'auto', label: 'Use my photos' },
          { value: 'pick', label: 'Pick up to 5' },
        ]}
      />
      <p className="text-sm text-muted-foreground">
        {mode === 'auto'
          ? 'Your page shows your property photos first, then your units’.'
          : `${picked.length} of ${HERO_MAX} picked. The star is the cover, the first picture guests see.`}
      </p>
      <ul className="grid grid-cols-3 gap-2" aria-label="Your photos">
        {photos.map((photo) => {
          const on = picked.includes(photo.file_id);
          return (
            <li key={photo.id} className="relative">
              <button
                type="button"
                aria-pressed={on}
                aria-label={photo.alt_text}
                onClick={() => toggle(photo.file_id)}
                disabled={!on && picked.length >= HERO_MAX}
                className={cn(
                  'press block aspect-[4/3] w-full overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50',
                  on ? 'border-primary' : 'border-transparent',
                )}
              >
                <img src={photo.url} alt="" className="size-full object-cover" loading="lazy" />
              </button>
              {on ? (
                <button
                  type="button"
                  aria-label={cover === photo.file_id ? 'Cover photo' : 'Make this the cover'}
                  aria-pressed={cover === photo.file_id}
                  onClick={() => setHero({ cover: photo.file_id, photos: picked }, 'hero')}
                  className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-card/90 text-muted-foreground aria-pressed:text-warning"
                >
                  <StarIcon
                    aria-hidden="true"
                    className="size-4 [[aria-pressed=true]>&]:fill-current"
                  />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
