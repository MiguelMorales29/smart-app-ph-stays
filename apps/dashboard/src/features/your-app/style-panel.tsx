import { useRef, useState, type ChangeEvent } from 'react';
import { ImageUpIcon, Loader2Icon } from 'lucide-react';
import { colourName, type PropertyPageDraft, type PublicPagePhoto } from '@smartapp/core';
import {
  STYLE_TWEAKS,
  pageIsDark,
  propertyStyles,
  tuneSwatches,
  tweakStyle,
  type PropertyStyle,
  type StyleId,
  type StyleTweak,
} from '@smartapp/core/style-designer';
import { Badge } from '@smartapp/ui/components/badge';
import { Button } from '@smartapp/ui/components/button';
import { ColorSwatch } from '@smartapp/ui/components/color-swatch';
import { Input } from '@smartapp/ui/components/input';
import { Label } from '@smartapp/ui/components/label';
import { SegmentedControl } from '@smartapp/ui/compositions/segmented-control';
import { cssVars } from '@smartapp/ui/lib/css-vars';
import { notify } from '@smartapp/ui/lib/notify';
import { cn } from '@smartapp/ui/lib/utils';
import { cropImage } from '@smartapp/data/compress-image';
import type { CropperAreaData } from '@smartapp/ui/components/cropper';
import { PhotoCropSheet } from '@smartapp/ui/compositions/photo-crop-sheet';
import { useUploadPhotoMutation } from '@/data/photos/upload';

import { LogoPlaces } from './logo-places';
import { removeWhiteBackground, squareLogo } from './logo-tools';
import { PaletteCheck } from './palette-check';
import type { DraftUpdate } from './part-panel';
import { useLogoColours } from './use-logo-colours';

const TAGLINE_MAX = 80;
const LOGO_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

const STYLE_NAMES: Readonly<Record<StyleId, string>> = {
  white: 'Clean white',
  tint: 'Soft tint',
  paper: 'Warm paper',
  pair: 'Two colours',
  night: 'Night',
  deep: 'Deep colour',
  ink: 'Ink',
  bold: 'Big colour',
};

const TWEAK_NAMES: Readonly<Record<StyleTweak, string>> = {
  lighter: 'Lighter',
  deeper: 'Deeper',
  warmer: 'Warmer',
  cooler: 'Cooler',
};

type ColourField = 'pageColor' | 'cardColor' | 'brandColor' | 'accentColor';

const COLOUR_ROWS: readonly { readonly field: ColourField; readonly label: string }[] = [
  { field: 'pageColor', label: 'Page (60)' },
  { field: 'cardColor', label: 'Cards (30)' },
  { field: 'brandColor', label: 'Buttons (10)' },
  { field: 'accentColor', label: 'Accent' },
];

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read'));
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
}

function StyleCard({
  style,
  picked,
  onPick,
}: {
  readonly style: PropertyStyle;
  readonly picked: boolean;
  readonly onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={picked}
      className={cn(
        'press flex flex-col gap-1.5 rounded-xl border p-1.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        picked ? 'border-primary ring-2 ring-primary' : 'border-border',
      )}
    >
      <span
        aria-hidden="true"
        className="relative flex h-14 flex-col justify-end gap-1 rounded-lg bg-(--s60) p-1.5"
        style={cssVars({
          '--s60': style.pageColor,
          '--s30': style.cardColor,
          '--s10': style.brandColor,
        })}
      >
        {style.best ? (
          <Badge className="absolute top-1 left-1 h-4 px-1 text-[10px]">Best match</Badge>
        ) : null}
        <span className="h-4 rounded bg-(--s30)" />
        <span className="h-2.5 w-1/2 rounded-full bg-(--s10)" />
      </span>
      <span className="truncate px-0.5 text-xs font-medium text-foreground">
        {STYLE_NAMES[style.id]}
      </span>
    </button>
  );
}

/**
 * Logo, colours and tagline (P5-6a): the logo cleaned up on this device, 8 styles made from it with a
 * best match, "More like this", fine-tuning each colour, and the readability checks.
 */
export function StylePanel({
  draft,
  update,
  logoSrc,
  onLogo,
  propertyName,
}: {
  readonly draft: PropertyPageDraft;
  readonly update: DraftUpdate;
  /** The logo's picture, for reading its colours. */
  readonly logoSrc: string | null;
  readonly onLogo: (photo: PublicPagePhoto) => void;
  readonly propertyName: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [cropTarget, setCropTarget] = useState<{
    readonly file: File;
    readonly src: string;
  } | null>(null);
  const { mutateAsync: upload } = useUploadPhotoMutation();
  const logo = useLogoColours(logoSrc);
  const reading = logo.status === 'ready' ? logo.reading : null;
  const set = propertyStyles(reading, draft.look.brandColor);
  const look = draft.look;
  const current: PropertyStyle = {
    id: 'white',
    group: 'light',
    seed: look.brandColor,
    pageColor: look.pageColor,
    cardColor: look.cardColor,
    brandColor: look.brandColor,
    dark: pageIsDark(look.pageColor),
    score: 0,
    best: false,
    ring: false,
    notes: [],
  };
  const swatches = tuneSwatches(set.seeds[0]?.hex ?? look.brandColor, look.pageColor);

  const applyColours = (
    colours: Partial<Pick<PropertyPageDraft['look'], ColourField>>,
    key: string,
  ) => update((d) => ({ ...d, look: { ...d.look, ...colours } }), key);

  const saveLogo = async (file: File, name: string) => {
    setBusy(true);
    try {
      const uploaded = await upload({ file, filename: name, purpose: 'logo' });
      const url = await fileToDataUrl(file);
      onLogo({ file_id: uploaded.fileId, url, alt: 'Logo' });
      update((d) => ({ ...d, logo: uploaded.fileId }), 'logo');
    } catch {
      notify.error("Couldn't add the logo. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  // A picked file opens the crop sheet first (P5 extras): "Use as is" trims and squares it for the
  // owner; "Use this crop" keeps only the square they framed.
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) {
      notify.error('Use a PNG, JPEG or WebP logo.');
      return;
    }
    setCropTarget({ file, src: URL.createObjectURL(file) });
  };

  const closeCrop = () => {
    if (cropTarget) URL.revokeObjectURL(cropTarget.src);
    setCropTarget(null);
  };

  const useLogoAsIs = async () => {
    if (!cropTarget) return;
    const { file } = cropTarget;
    closeCrop();
    try {
      await saveLogo(await squareLogo(file), file.name);
    } catch {
      notify.error('Use a PNG, JPEG or WebP logo.');
    }
  };

  const useLogoCrop = async (area: CropperAreaData) => {
    if (!cropTarget) return;
    const { file } = cropTarget;
    closeCrop();
    try {
      // Lossless, so thin lines and letters in a logo stay sharp.
      const cropped = await cropImage(file, area, { lossless: true });
      const name = `${file.name.replace(/\.[^.]+$/, '') || 'logo'}.png`;
      await saveLogo(new File([cropped], name, { type: 'image/png' }), name);
    } catch {
      notify.error("Couldn't crop the logo. Try again.");
    }
  };

  const onRemoveWhite = async () => {
    if (!logoSrc) return;
    try {
      await saveLogo(await removeWhiteBackground(logoSrc), 'logo.png');
    } catch {
      notify.error("Couldn't change the logo. Try again.");
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4" data-slot="part-panel">
      <section aria-labelledby="style-logo-title" className="flex flex-col gap-3">
        <h3 id="style-logo-title" className="text-sm font-medium text-muted-foreground">
          Logo
        </h3>
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'flex size-16 shrink-0 items-center justify-center overflow-hidden border border-border bg-card',
              look.logoShape === 'circle' ? 'rounded-full' : 'rounded-2xl',
            )}
          >
            {logoSrc ? (
              <img src={logoSrc} alt="Your logo" className="size-full object-contain" />
            ) : (
              <ImageUpIcon aria-hidden="true" className="size-6 text-muted-foreground" />
            )}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="min-h-11 sm:min-h-9"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              {busy ? <Loader2Icon aria-hidden="true" className="animate-spin" /> : null}
              {draft.logo ? 'Change logo' : 'Add logo'}
            </Button>
            {reading?.whiteBox ? (
              <Button
                variant="ghost"
                className="min-h-11 sm:min-h-9"
                disabled={busy}
                onClick={() => void onRemoveWhite()}
              >
                Remove white background
              </Button>
            ) : null}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label="Logo file"
            onChange={onFile}
          />
        </div>
        <PhotoCropSheet
          open={cropTarget !== null}
          onOpenChange={(open) => {
            if (!open) closeCrop();
          }}
          src={cropTarget?.src ?? null}
          title="Fit your logo"
          description="Frame your logo in the square. Drag to move; pinch or use the buttons to zoom."
          aspectRatio={1}
          shape={look.logoShape === 'circle' ? 'circle' : 'rectangle'}
          primaryAction="use-as-is"
          useAsIsLabel="Use as is"
          confirmLabel="Use this crop"
          onUseAsIs={useLogoAsIs}
          onConfirm={useLogoCrop}
        />
        <p className="text-sm text-muted-foreground">
          A square PNG works best, at least 256 px. We trim the empty edges for you.
        </p>
        <SegmentedControl
          aria-label="Logo shape"
          value={look.logoShape}
          onValueChange={(logoShape) =>
            update((d) => ({ ...d, look: { ...d.look, logoShape } }), 'logoShape')
          }
          options={[
            { value: 'rounded', label: 'Rounded' },
            { value: 'circle', label: 'Circle' },
          ]}
        />
        {logoSrc ? (
          <LogoPlaces
            logoSrc={logoSrc}
            look={look}
            name={propertyName}
            homeScreenName={draft.install.homeScreenName}
            splashColor={draft.install.splashColor}
          />
        ) : null}
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor="your-app-tagline">Tagline</Label>
        <Input
          id="your-app-tagline"
          value={draft.tagline ?? ''}
          maxLength={TAGLINE_MAX}
          placeholder="Your weekend above the clouds"
          onChange={(event) => {
            const next = event.target.value;
            update((d) => ({ ...d, tagline: next.length > 0 ? next : null }), 'tagline');
          }}
        />
        <p className="text-sm text-muted-foreground">
          One line under your name, at the top of your page. {(draft.tagline ?? '').length}/
          {TAGLINE_MAX}
        </p>
      </section>

      <section aria-labelledby="style-styles-title" className="flex flex-col gap-2">
        <h3 id="style-styles-title" className="text-sm font-medium text-muted-foreground">
          {reading
            ? 'Styles made from your logo'
            : `Styles made from ${colourName(look.brandColor).toLowerCase()}`}
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-slot="style-cards">
          {set.styles.map((style) => (
            <StyleCard
              key={style.id}
              style={style}
              picked={
                style.pageColor === look.pageColor &&
                style.cardColor === look.cardColor &&
                style.brandColor === look.brandColor
              }
              onPick={() =>
                applyColours(
                  {
                    pageColor: style.pageColor,
                    cardColor: style.cardColor,
                    brandColor: style.brandColor,
                  },
                  `style:${style.id}`,
                )
              }
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">More like this:</span>
          {STYLE_TWEAKS.map((tweak) => (
            <Button
              key={tweak}
              variant="outline"
              size="sm"
              onClick={() => {
                const next = tweakStyle(current, tweak);
                applyColours(
                  { pageColor: next.pageColor, cardColor: next.cardColor },
                  `tweak:${tweak}`,
                );
              }}
            >
              {TWEAK_NAMES[tweak]}
            </Button>
          ))}
        </div>
      </section>

      <section aria-labelledby="style-tune-title" className="flex flex-col gap-3">
        <h3 id="style-tune-title" className="text-sm font-medium text-muted-foreground">
          Fine-tune each colour
        </h3>
        {COLOUR_ROWS.map(({ field, label }) => {
          const value = look[field];
          const choices =
            field === 'pageColor'
              ? swatches.page.map((s) => s.hex)
              : field === 'cardColor'
                ? swatches.card.map((s) => s.hex)
                : set.seeds.map((s) => s.hex).concat(set.partner);
          return (
            <div key={field} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`your-app-${field}`}>{label}</Label>
                <span className="text-xs text-muted-foreground">{colourName(value)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[...new Set(choices)].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`${label}: ${colourName(hex)}`}
                    aria-pressed={hex.toUpperCase() === value.toUpperCase()}
                    onClick={() => applyColours({ [field]: hex.toUpperCase() }, field)}
                    className="press rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-2 aria-pressed:ring-primary"
                  >
                    <ColorSwatch color={hex} className="size-8 rounded-md" />
                  </button>
                ))}
                <label className="press relative flex size-8 cursor-pointer items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                  <span aria-hidden="true">+</span>
                  <input
                    id={`your-app-${field}`}
                    type="color"
                    value={value.toLowerCase()}
                    onChange={(event) =>
                      applyColours({ [field]: event.target.value.toUpperCase() }, field)
                    }
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                    aria-label={`${label}: any colour`}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </section>

      <PaletteCheck look={look} />
    </div>
  );
}
