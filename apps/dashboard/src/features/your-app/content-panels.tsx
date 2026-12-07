import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { compressImage } from '@smartapp/data/compress-image';
import type { CropperAreaData } from '@smartapp/ui/components/cropper';
import { PhotoCropSheet } from '@smartapp/ui/compositions/photo-crop-sheet';
import { useUploadPhotoMutation } from '@/data/photos/upload';
import { Link } from '@tanstack/react-router';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ImagePlusIcon,
  Loader2Icon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import {
  CANCELLATION_PRESET_COPY,
  calendarDateSchema,
  type EditorPart,
  type PropertyPageDraft,
  type PropertyView,
  type PublicPagePhoto,
} from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { Input } from '@smartapp/ui/components/input';
import { Textarea } from '@smartapp/ui/components/textarea';
import { ChoiceChip } from '@smartapp/ui/compositions/choice-chip';
import { FieldCount, orNull } from '@smartapp/ui/compositions/field-count';
import { RowGroup, RowSwitch } from '@smartapp/ui/compositions/grouped-rows';
import { SegmentedControl } from '@smartapp/ui/compositions/segmented-control';
import { notify } from '@smartapp/ui/lib/notify';
import { cn } from '@smartapp/ui/lib/utils';

import type { DraftUpdate } from './part-panel';

type Draft = PropertyPageDraft;
type Banner = Draft['look']['banners'][number];
type Faq = Draft['faq'][number];

export interface ContentPanelProps {
  readonly draft: Draft;
  readonly update: DraftUpdate;
  readonly view: PropertyView;
  /** Undo the last change (the remove toasts offer it). */
  readonly undo: () => void;
  /** A picture added in this session (a new banner photo), so the preview shows it at once. */
  readonly onMedia: (photo: PublicPagePhoto) => void;
}

function move<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

function MoveButtons({
  index,
  count,
  label,
  onMove,
  onRemove,
}: {
  readonly index: number;
  readonly count: number;
  readonly label: string;
  readonly onMove: (to: number) => void;
  readonly onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      >
        <ArrowUpIcon aria-hidden="true" />
        <span className="sr-only">Move {label} up</span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
      >
        <ArrowDownIcon aria-hidden="true" />
        <span className="sr-only">Move {label} down</span>
      </Button>
      <Button variant="ghost" size="icon" className="size-9" onClick={onRemove}>
        <Trash2Icon aria-hidden="true" />
        <span className="sr-only">Remove {label}</span>
      </Button>
    </div>
  );
}

function Panel({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 p-4" data-slot="part-panel">
      {children}
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  max,
  onChange,
  rows,
  hint,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly max: number;
  readonly onChange: (value: string) => void;
  readonly rows?: number | undefined;
  readonly hint?: string | undefined;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <FieldCount htmlFor={id} used={value.length} max={max}>
        {label}
      </FieldCount>
      {rows ? (
        <Textarea
          id={id}
          value={value}
          maxLength={max}
          rows={rows}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          id={id}
          value={value}
          maxLength={max}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

const BANNER_MAX = 3;
const BANNER_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read'));
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(blob);
  });
}

/** Promo banners (P5-6b): up to 3 photos with a title, a line, a description and one button. */
export function BannersPanel({ draft, update, view, undo, onMedia }: ContentPanelProps) {
  const banners = draft.look.banners;
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<number | null>(null);
  const [busyIndex, setBusyIndex] = useState<number | null>(null);
  const [cropTarget, setCropTarget] = useState<{
    readonly index: number;
    readonly file: File;
    readonly src: string;
  } | null>(null);
  const { mutateAsync: upload } = useUploadPhotoMutation();
  // Photos uploaded here this session, shown first in every banner's strip.
  const [uploaded, setUploaded] = useState<{ readonly file_id: string; readonly url: string }[]>(
    [],
  );

  const pickFile = (index: number) => {
    setUploadFor(index);
    fileRef.current?.click();
  };
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploadFor === null) return;
    if (!BANNER_TYPES.includes(file.type)) {
      notify.error('Use a JPEG, PNG or WebP photo.');
      return;
    }
    setCropTarget({ index: uploadFor, file, src: URL.createObjectURL(file) });
  };
  const closeCrop = () => {
    if (cropTarget) URL.revokeObjectURL(cropTarget.src);
    setCropTarget(null);
  };
  // A new banner photo is framed at 16:9 (the banner's shape), shrunk on the device, then saved as
  // a property photo. The preview shows it at once from this session's copy.
  const useCrop = async (area: CropperAreaData) => {
    if (!cropTarget) return;
    const { index, file } = cropTarget;
    closeCrop();
    setBusyIndex(index);
    try {
      const shrunk = await compressImage(file, { crop: area, maxSide: 1600 });
      const name = `${file.name.replace(/\.[^.]+$/, '') || 'banner'}.webp`;
      const uploaded = await upload({
        file: shrunk.blob,
        filename: name,
        purpose: 'property_photo',
        width: shrunk.width,
        height: shrunk.height,
      });
      // A new photo needs its own description; the old one described the old photo.
      const alt = 'Promo banner photo';
      const url = await blobToDataUrl(shrunk.blob);
      onMedia({ file_id: uploaded.fileId, url, alt });
      setUploaded((current) => [{ file_id: uploaded.fileId, url }, ...current]);
      patch(index, { photo: uploaded.fileId, alt }, 'photo');
    } catch {
      notify.error("Couldn't add the photo. Check your connection and try again.");
    } finally {
      setBusyIndex(null);
    }
  };

  const setBanners = (next: Banner[], key: string) =>
    update((d) => ({ ...d, look: { ...d.look, banners: next } }), key);
  const patch = (index: number, change: Partial<Banner>, key: string) =>
    setBanners(
      banners.map((b, i) => (i === index ? { ...b, ...change } : b)),
      `banner:${index}:${key}`,
    );
  const firstPhoto =
    view.photos.find((p) => !banners.some((b) => b.photo === p.file_id)) ?? view.photos[0];
  const unitLinks = view.units.map((u) => ({
    value: `/${view.property.slug}/units/${u.slug}`,
    label: u.name,
  }));

  return (
    <Panel>
      {banners.map((banner, index) => (
        <section
          key={`${banner.photo}-${index}`}
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3"
          aria-label={`Banner ${index + 1}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium text-foreground">Banner {index + 1}</h3>
            <MoveButtons
              index={index}
              count={banners.length}
              label={`banner ${index + 1}`}
              onMove={(to) => setBanners(move(banners, index, to), 'banners:order')}
              onRemove={() => {
                setBanners(
                  banners.filter((_, i) => i !== index),
                  'banners:remove',
                );
                notify.success('Banner removed', { onUndo: undo });
              }}
            />
          </div>
          <div
            className="flex gap-2 overflow-x-auto pb-1"
            role="radiogroup"
            aria-label={`Banner ${index + 1} photo`}
          >
            <button
              type="button"
              onClick={() => pickFile(index)}
              disabled={busyIndex !== null}
              className="press flex aspect-video w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border text-xs text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {busyIndex === index ? (
                <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <ImagePlusIcon aria-hidden="true" className="size-4" />
              )}
              Upload
            </button>
            {uploaded.map((photo) => (
              <button
                key={photo.file_id}
                type="button"
                role="radio"
                aria-checked={photo.file_id === banner.photo}
                aria-label="Your uploaded photo"
                onClick={() => patch(index, { photo: photo.file_id }, 'photo')}
                className={cn(
                  'press aspect-video w-24 shrink-0 overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  photo.file_id === banner.photo ? 'border-primary' : 'border-transparent',
                )}
              >
                <img src={photo.url} alt="" className="size-full object-cover" />
              </button>
            ))}
            {view.photos.slice(0, 12).map((photo) => (
              <button
                key={photo.id}
                type="button"
                role="radio"
                aria-checked={photo.file_id === banner.photo}
                aria-label={photo.alt_text}
                onClick={() =>
                  patch(
                    index,
                    { photo: photo.file_id, alt: banner.alt || photo.alt_text.slice(0, 120) },
                    'photo',
                  )
                }
                className={cn(
                  'press aspect-video w-24 shrink-0 overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  photo.file_id === banner.photo ? 'border-primary' : 'border-transparent',
                )}
              >
                <img src={photo.url} alt="" className="size-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
          <TextField
            id={`banner-${index}-title`}
            label="Title"
            value={banner.title ?? ''}
            max={40}
            onChange={(v) => patch(index, { title: orNull(v) }, 'title')}
          />
          <TextField
            id={`banner-${index}-line`}
            label="Line under it"
            value={banner.line ?? ''}
            max={90}
            onChange={(v) => patch(index, { line: orNull(v) }, 'line')}
          />
          <TextField
            id={`banner-${index}-alt`}
            label="What the photo shows"
            value={banner.alt}
            max={120}
            hint="Read aloud for guests who can't see the photo."
            onChange={(v) => {
              if (v.trim()) patch(index, { alt: v }, 'alt');
            }}
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">Button goes to</span>
            <div className="flex flex-wrap gap-2">
              <ChoiceChip
                pressed={banner.link === null}
                onPressedChange={() => patch(index, { link: null }, 'link')}
              >
                No button
              </ChoiceChip>
              {unitLinks.map((link) => (
                <ChoiceChip
                  key={link.value}
                  pressed={banner.link === link.value}
                  onPressedChange={() => patch(index, { link: link.value }, 'link')}
                >
                  {link.label}
                </ChoiceChip>
              ))}
            </div>
          </div>
        </section>
      ))}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Banner photo file"
        onChange={onFile}
      />
      <PhotoCropSheet
        open={cropTarget !== null}
        onOpenChange={(open) => {
          if (!open) closeCrop();
        }}
        src={cropTarget?.src ?? null}
        title="Fit your banner photo"
        description="Banners are wide (16:9). Drag to move; pinch or use the buttons to zoom."
        aspectRatio={16 / 9}
        primaryAction="crop"
        confirmLabel="Use this photo"
        onConfirm={useCrop}
      />
      {banners.length < BANNER_MAX && firstPhoto ? (
        <Button
          variant="outline"
          className="min-h-11 self-start sm:min-h-9"
          onClick={() =>
            setBanners(
              [
                ...banners,
                {
                  photo: firstPhoto.file_id,
                  alt: firstPhoto.alt_text.slice(0, 120),
                  title: null,
                  line: null,
                  link: null,
                },
              ],
              'banners:add',
            )
          }
        >
          <PlusIcon aria-hidden="true" />
          Add a banner
        </Button>
      ) : null}
      <RowGroup title="Moving on its own">
        <RowSwitch
          label="Slide to the next banner"
          checked={draft.look.bannerAutoplay}
          onCheckedChange={(on) =>
            update((d) => ({ ...d, look: { ...d.look, bannerAutoplay: on } }), 'bannerAutoplay')
          }
        />
      </RowGroup>
      {draft.look.bannerAutoplay ? (
        <SegmentedControl
          aria-label="Seconds per banner"
          value={String(draft.look.bannerSeconds)}
          onValueChange={(v) =>
            update(
              (d) => ({ ...d, look: { ...d.look, bannerSeconds: Number(v) } }),
              'bannerSeconds',
            )
          }
          options={['4', '5', '7', '10'].map((v) => ({ value: v, label: `${v} s` }))}
        />
      ) : null}
    </Panel>
  );
}

const TONES = [
  { value: 'info', label: 'News' },
  { value: 'success', label: 'Good news' },
  { value: 'warning', label: 'Heads up' },
] as const;

/** Announcement (P5-6b): one short message, its tone and an optional last day. */
export function AnnouncementPanel({ draft, update }: ContentPanelProps) {
  const announcement = draft.look.announcement;
  const set = (next: Draft['look']['announcement'], key: string) =>
    update(
      (d) => ({
        ...d,
        look: {
          ...d.look,
          announcement: next,
          // Writing a message turns the part on.
          sections: next ? { ...d.look.sections, announcement: true } : d.look.sections,
        },
      }),
      key,
    );
  const text = announcement?.text ?? '';
  return (
    <Panel>
      <TextField
        id="announcement-text"
        label="Message"
        value={text}
        max={200}
        rows={3}
        hint="Shows at the top of your page until you remove it or its last day passes."
        onChange={(v) =>
          set(
            v.trim()
              ? {
                  text: v,
                  tone: announcement?.tone ?? 'info',
                  endDate: announcement?.endDate ?? null,
                }
              : null,
            'announcement:text',
          )
        }
      />
      {announcement ? (
        <>
          <SegmentedControl
            aria-label="Tone"
            value={announcement.tone}
            onValueChange={(tone) => set({ ...announcement, tone }, 'announcement:tone')}
            options={TONES.map((t) => ({ value: t.value, label: t.label }))}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="announcement-end" className="text-sm font-medium text-foreground">
              Last day (optional)
            </label>
            <Input
              id="announcement-end"
              type="date"
              value={announcement.endDate ?? ''}
              onChange={(event) => {
                const parsed = calendarDateSchema.safeParse(event.target.value);
                set(
                  { ...announcement, endDate: parsed.success ? parsed.data : null },
                  'announcement:end',
                );
              }}
            />
          </div>
        </>
      ) : null}
    </Panel>
  );
}

/** About and host (P5-6b): the story, the host's name and languages; worked-out facts stay read-only. */
export function AboutPanel({ draft, update, view }: ContentPanelProps) {
  const [language, setLanguage] = useState('');
  const host = draft.host;
  const setHost = (patch: Partial<Draft['host']>, key: string) =>
    update((d) => ({ ...d, host: { ...d.host, ...patch } }), key);
  const addLanguage = () => {
    const next = language.trim();
    if (next && !host.languages.includes(next))
      setHost({ languages: [...host.languages, next] }, 'host:languages');
    setLanguage('');
  };
  return (
    <Panel>
      <TextField
        id="your-app-about"
        label="About your place"
        value={draft.about ?? ''}
        max={600}
        rows={6}
        hint="What makes a stay here special, in a few sentences."
        onChange={(v) => update((d) => ({ ...d, about: orNull(v) }), 'about')}
      />
      <TextField
        id="your-app-host"
        label="Host name guests see"
        value={host.displayName}
        max={80}
        onChange={(v) => v.trim() && setHost({ displayName: v }, 'host:name')}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="your-app-language" className="text-sm font-medium text-foreground">
          Languages you speak
        </label>
        <div className="flex flex-wrap gap-2">
          {host.languages.map((lang) => (
            <ChoiceChip
              key={lang}
              pressed
              onPressedChange={() =>
                setHost({ languages: host.languages.filter((l) => l !== lang) }, 'host:languages')
              }
            >
              {lang}
            </ChoiceChip>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            id="your-app-language"
            value={language}
            maxLength={40}
            placeholder="Bisaya"
            onChange={(event) => setLanguage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addLanguage();
              }
            }}
          />
          <Button variant="outline" onClick={addLanguage}>
            Add
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Guests also see when {view.property.name} joined and how fast you reply. We work those out
        for you.
      </p>
    </Panel>
  );
}

const FEATURED_MAX = 4;

/** Units (P5-6b): up to 4 shown first, in order, and their photos moving on their own. */
export function UnitsPanel({ draft, update, view }: ContentPanelProps) {
  const featured = draft.units;
  const setUnits = (units: string[], key: string) => update((d) => ({ ...d, units }), key);
  return (
    <Panel>
      <p className="text-sm text-muted-foreground">
        Pick up to {FEATURED_MAX} to show first. The rest follow in your usual order.
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {view.units.map((unit) => {
          const index = featured.indexOf(unit.id);
          const on = index >= 0;
          return (
            <li key={unit.id} className="flex min-h-13 items-center gap-2 px-3 py-1.5">
              <ChoiceChip
                pressed={on}
                onPressedChange={(next) => {
                  if (next && featured.length < FEATURED_MAX)
                    setUnits([...featured, unit.id], 'units');
                  if (!next)
                    setUnits(
                      featured.filter((id) => id !== unit.id),
                      'units',
                    );
                }}
              >
                {on ? `${index + 1}` : 'Show first'}
              </ChoiceChip>
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{unit.name}</span>
              {on ? (
                <span className="flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    disabled={index === 0}
                    onClick={() => setUnits(move(featured, index, index - 1), 'units:order')}
                  >
                    <ArrowUpIcon aria-hidden="true" />
                    <span className="sr-only">Move {unit.name} up</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    disabled={index === featured.length - 1}
                    onClick={() => setUnits(move(featured, index, index + 1), 'units:order')}
                  >
                    <ArrowDownIcon aria-hidden="true" />
                    <span className="sr-only">Move {unit.name} down</span>
                  </Button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <RowGroup title="Unit photos">
        <RowSwitch
          label="Slide through each unit's photos"
          checked={draft.look.unitCardAutoplay}
          onCheckedChange={(on) =>
            update((d) => ({ ...d, look: { ...d.look, unitCardAutoplay: on } }), 'unitCardAutoplay')
          }
        />
      </RowGroup>
      {draft.look.unitCardAutoplay ? (
        <SegmentedControl
          aria-label="Seconds per photo"
          value={String(draft.look.unitCardSeconds)}
          onValueChange={(v) => {
            const seconds = v === '5' ? 5 : v === '10' ? 10 : 7;
            update(
              (d) => ({ ...d, look: { ...d.look, unitCardSeconds: seconds } }),
              'unitCardSeconds',
            );
          }}
          options={['5', '7', '10'].map((v) => ({ value: v, label: `${v} s` }))}
        />
      ) : null}
      <Button
        variant="link"
        className="self-start px-0"
        nativeButton={false}
        render={<Link to="/units" />}
      >
        Change prices in Units
      </Button>
    </Panel>
  );
}

const HIGHLIGHT_MAX = 6;

/** Highlights (P5-6b): up to 6 amenities shown as big icons near the top. */
export function HighlightsPanel({ draft, update, view }: ContentPanelProps) {
  const picked = draft.highlights;
  return (
    <Panel>
      <p className="text-sm text-muted-foreground">
        {picked.length} of {HIGHLIGHT_MAX} picked. Pick what guests ask about most.
      </p>
      <div className="flex flex-wrap gap-2">
        {view.amenities.map((amenity) => {
          const on = picked.includes(amenity.id);
          return (
            <ChoiceChip
              key={amenity.id}
              pressed={on}
              onPressedChange={(next) => {
                if (next && picked.length < HIGHLIGHT_MAX)
                  update(
                    (d) => ({ ...d, highlights: [...d.highlights, amenity.id] }),
                    'highlights',
                  );
                if (!next)
                  update(
                    (d) => ({ ...d, highlights: d.highlights.filter((id) => id !== amenity.id) }),
                    'highlights',
                  );
              }}
            >
              {amenity.label}
            </ChoiceChip>
          );
        })}
      </div>
    </Panel>
  );
}

const OWNED: Partial<Record<EditorPart, { readonly to: string; readonly text: string }>> = {
  rules: {
    to: '/settings/policies',
    text: 'Check-in rules, house rules and your cancellation policy come from Settings.',
  },
  location: {
    to: '/settings/property',
    text: 'Your area, map pin and contact links come from Settings.',
  },
  times: {
    to: '/settings/hours',
    text: 'Check-in and check-out times and your reply hours come from Settings.',
  },
};

/** Rules, Location and Times (P5-6b): shown or hidden here, changed in Settings. */
export function OwnedPanel({ part, view }: ContentPanelProps & { readonly part: EditorPart }) {
  const owned = OWNED[part];
  if (!owned) return null;
  const p = view.property;
  const facts =
    part === 'rules'
      ? [
          p.cancellation_preset
            ? CANCELLATION_PRESET_COPY[p.cancellation_preset].label
            : 'No cancellation policy yet',
          `${view.house_rules.length} house rules`,
        ]
      : part === 'location'
        ? [
            [p.city, p.province].filter(Boolean).join(', '),
            p.show_exact_location ? 'Exact address shown' : 'Exact address shared after payment',
          ]
        : [`Check-in ${time12(p.checkin_time)}`, `Check-out ${time12(p.checkout_time)}`];
  return (
    <Panel>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {facts.map((fact) => (
          <li key={fact} className="px-4 py-3 text-sm text-foreground">
            {fact}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">{owned.text}</p>
      <Button
        variant="outline"
        className="min-h-11 self-start sm:min-h-9"
        nativeButton={false}
        render={<Link to={owned.to} />}
      >
        Change in Settings
      </Button>
    </Panel>
  );
}

/** "14:00" or "14:00:00" → "2:00 PM". */
export function time12(value: string | null | undefined): string {
  if (!value) return 'not set';
  const [h = '0', m = '00'] = value.split(':');
  const hour = Number(h);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${m.padStart(2, '0')} ${suffix}`;
}

/** The 6 suggested questions, answered from Settings (P5-6b). Only ones we can answer show. */
export function suggestedQuestions(view: PropertyView): Faq[] {
  const p = view.property;
  const has = (code: string) => view.amenities.some((a) => a.code === code);
  const out: Faq[] = [
    {
      question: 'What time is check-in and check-out?',
      answer: `Check-in is from ${time12(p.checkin_time)} and check-out is until ${time12(p.checkout_time)}.`,
    },
    {
      question: 'Is there parking?',
      answer: has('parking')
        ? 'Yes, there is parking for guests.'
        : 'There is no parking on site. Ask us about nearby parking.',
    },
    {
      question: 'Can I bring my pet?',
      answer: has('pet_friendly')
        ? 'Yes, pets are welcome. Tell us about your pet when you book.'
        : 'Sorry, pets are not allowed.',
    },
    {
      question: 'Do I need to show an ID?',
      answer: p.guest_ids_required
        ? 'Yes. Every guest shows a valid ID before arrival.'
        : 'No ID upload is needed before arrival.',
    },
    ...(p.cancellation_preset
      ? [
          {
            question: 'What if I need to cancel?',
            answer: CANCELLATION_PRESET_COPY[p.cancellation_preset].summary,
          },
        ]
      : []),
    {
      question: 'Is there Wi-Fi?',
      answer: has('wifi')
        ? 'Yes, free Wi-Fi in every unit.'
        : 'There is no Wi-Fi. Mobile data works well here.',
    },
  ];
  return out.map((faq) => ({
    question: faq.question.slice(0, 200),
    answer: faq.answer.slice(0, 300),
  }));
}

const FAQ_MAX = 10;

/** Questions and answers (P5-6b): up to 10, add, edit, reorder, delete with Undo, 6 suggestions. */
export function FaqPanel({ draft, update, view, undo }: ContentPanelProps) {
  const faq = draft.faq;
  const setFaq = (next: Faq[], key: string) => update((d) => ({ ...d, faq: next }), key);
  const suggestions = suggestedQuestions(view).filter(
    (s) => !faq.some((f) => f.question === s.question),
  );
  return (
    <Panel>
      {faq.map((item, index) => (
        <section
          key={index}
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3"
          aria-label={`Question ${index + 1}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium text-foreground">Question {index + 1}</h3>
            <MoveButtons
              index={index}
              count={faq.length}
              label={`question ${index + 1}`}
              onMove={(to) => setFaq(move(faq, index, to), 'faq:order')}
              onRemove={() => {
                setFaq(
                  faq.filter((_, i) => i !== index),
                  'faq:remove',
                );
                notify.success('Question removed', { onUndo: undo });
              }}
            />
          </div>
          <TextField
            id={`faq-${index}-q`}
            label="Question"
            value={item.question}
            max={200}
            onChange={(v) =>
              v.trim() &&
              setFaq(
                faq.map((f, i) => (i === index ? { ...f, question: v } : f)),
                `faq:${index}:q`,
              )
            }
          />
          <TextField
            id={`faq-${index}-a`}
            label="Answer"
            value={item.answer}
            max={300}
            rows={3}
            onChange={(v) =>
              v.trim() &&
              setFaq(
                faq.map((f, i) => (i === index ? { ...f, answer: v } : f)),
                `faq:${index}:a`,
              )
            }
          />
        </section>
      ))}
      {faq.length < FAQ_MAX ? (
        <Button
          variant="outline"
          className="min-h-11 self-start sm:min-h-9"
          onClick={() =>
            setFaq([...faq, { question: 'New question', answer: 'Your answer' }], 'faq:add')
          }
        >
          <PlusIcon aria-hidden="true" />
          Add a question
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">
          You have the most questions a page can show (10).
        </p>
      )}
      {suggestions.length > 0 && faq.length < FAQ_MAX ? (
        <section aria-labelledby="faq-suggested" className="flex flex-col gap-2">
          <h3 id="faq-suggested" className="text-sm font-medium text-muted-foreground">
            Suggested, answered from your settings
          </h3>
          <ul className="flex flex-col gap-2">
            {suggestions.map((s) => (
              <li
                key={s.question}
                className="flex items-start gap-3 rounded-xl border border-border bg-card p-3"
              >
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium text-foreground">{s.question}</span>
                  <span className="block text-muted-foreground">{s.answer}</span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => faq.length < FAQ_MAX && setFaq([...faq, s], 'faq:suggested')}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Panel>
  );
}

/** Share and search (P5-6b): the title and description links show, the share picture, and hiding. */
export function SeoPanel({ draft, update, view }: ContentPanelProps) {
  const seo = draft.seo;
  const set = (patch: Partial<Draft['seo']>, key: string) =>
    update((d) => ({ ...d, seo: { ...d.seo, ...patch } }), key);
  return (
    <Panel>
      <TextField
        id="seo-title"
        label="Title in links and search"
        value={seo.title ?? ''}
        max={60}
        hint={`Empty uses “${view.property.name}”.`}
        onChange={(v) => set({ title: orNull(v) }, 'seo:title')}
      />
      <TextField
        id="seo-description"
        label="Description"
        value={seo.description ?? ''}
        max={155}
        rows={3}
        hint="Empty uses your tagline."
        onChange={(v) => set({ description: orNull(v) }, 'seo:description')}
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-foreground">Share picture</span>
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="radiogroup"
          aria-label="Share picture"
        >
          <button
            type="button"
            role="radio"
            aria-checked={seo.sharePictureFile === null}
            onClick={() => set({ sharePictureFile: null }, 'seo:picture')}
            className={cn(
              'press flex aspect-[1200/630] w-28 shrink-0 items-center justify-center rounded-lg border-2 bg-muted p-1 text-center text-xs text-foreground',
              seo.sharePictureFile === null ? 'border-primary' : 'border-transparent',
            )}
          >
            Made from your name and logo
          </button>
          {view.photos.slice(0, 8).map((photo) => (
            <button
              key={photo.id}
              type="button"
              role="radio"
              aria-checked={seo.sharePictureFile === photo.file_id}
              aria-label={photo.alt_text}
              onClick={() => set({ sharePictureFile: photo.file_id }, 'seo:picture')}
              className={cn(
                'press aspect-[1200/630] w-28 shrink-0 overflow-hidden rounded-lg border-2',
                seo.sharePictureFile === photo.file_id ? 'border-primary' : 'border-transparent',
              )}
            >
              <img src={photo.url} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
      <RowGroup>
        <RowSwitch
          label="Hide from search while setting up"
          hint="Your link still works for anyone you send it to."
          checked={seo.hideFromSearch}
          onCheckedChange={(on) => set({ hideFromSearch: on }, 'seo:hide')}
        />
      </RowGroup>
    </Panel>
  );
}
