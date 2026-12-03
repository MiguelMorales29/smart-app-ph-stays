import {
  EDITOR_PART_NAMES,
  FONT_PAIR_NAMES,
  colourName,
  partIsOn,
  partSwitchKeys,
  type EditorPart,
  type PropertyPageDraft,
} from '@smartapp/core';
import {
  BedDoubleIcon,
  ClockIcon,
  ImageIcon,
  InfoIcon,
  MapPinIcon,
  MegaphoneIcon,
  MessageCircleQuestionIcon,
  PaletteIcon,
  ScrollTextIcon,
  Share2Icon,
  SmartphoneIcon,
  SparklesIcon,
  TypeIcon,
  GalleryHorizontalIcon,
  type LucideIcon,
} from 'lucide-react';

/** The 5 groups of Your Smart App (D100), in the order the page reads top to bottom. */
export const PART_GROUPS: readonly {
  readonly title: string;
  readonly parts: readonly EditorPart[];
}[] = [
  { title: 'Look', parts: ['style', 'fonts', 'install'] },
  { title: 'Top of page', parts: ['hero', 'banners', 'announcement'] },
  { title: 'Stays', parts: ['units', 'highlights'] },
  { title: 'About and rules', parts: ['about', 'rules', 'times', 'location', 'faq'] },
  { title: 'Sharing', parts: ['seo'] },
];

export const PART_ICONS: Readonly<Record<EditorPart, LucideIcon>> = {
  style: PaletteIcon,
  fonts: TypeIcon,
  install: SmartphoneIcon,
  hero: ImageIcon,
  banners: GalleryHorizontalIcon,
  announcement: MegaphoneIcon,
  about: InfoIcon,
  units: BedDoubleIcon,
  highlights: SparklesIcon,
  rules: ScrollTextIcon,
  location: MapPinIcon,
  times: ClockIcon,
  faq: MessageCircleQuestionIcon,
  seo: Share2Icon,
};

export function partName(part: EditorPart): string {
  return EDITOR_PART_NAMES[part];
}

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The one-line value under each part's name. */
export function partSummary(part: EditorPart, draft: PropertyPageDraft): string {
  switch (part) {
    case 'style':
      return draft.tagline?.trim()
        ? draft.tagline
        : `${draft.logo ? 'Logo' : 'No logo yet'} · ${colourName(draft.look.brandColor)}`;
    case 'fonts':
      return FONT_PAIR_NAMES[draft.look.fontPair];
    case 'install':
      return `Home screen name “${draft.install.homeScreenName}”`;
    case 'hero':
      return draft.hero.photos.length === 0
        ? 'Uses your property photos'
        : count(draft.hero.photos.length, 'photo', 'photos');
    case 'banners':
      return draft.look.banners.length === 0
        ? 'No banners'
        : count(draft.look.banners.length, 'banner', 'banners');
    case 'announcement':
      return draft.look.announcement?.text ?? 'No announcement';
    case 'about':
      return draft.about?.trim() ? draft.about : 'Not written yet';
    case 'units':
      return draft.units.length === 0
        ? 'All listed units'
        : `${count(draft.units.length, 'unit', 'units')} shown first`;
    case 'highlights':
      return draft.highlights.length === 0
        ? 'None picked'
        : count(draft.highlights.length, 'highlight', 'highlights');
    case 'rules':
      return 'Check-in, house rules and cancellation';
    case 'location':
      return 'Area, map and how to reach you';
    case 'times':
      return 'Check-in, check-out and reply hours';
    case 'faq':
      return draft.faq.length === 0
        ? 'No questions yet'
        : count(draft.faq.length, 'question', 'questions');
    case 'seo':
      return draft.seo.title?.trim() || 'Uses your page name';
  }
}

/** Parts that still need the owner get a dot (the quick start covers logo, style and publish). */
export function partNeedsYou(part: EditorPart, draft: PropertyPageDraft): boolean {
  switch (part) {
    case 'style':
      return draft.logo === null;
    case 'about':
      return !draft.about?.trim();
    case 'faq':
      return draft.faq.length === 0;
    default:
      return false;
  }
}

/** Whether the part has a show or hide switch, and whether it is shown. */
export function partSwitch(part: EditorPart, draft: PropertyPageDraft): boolean | null {
  return partSwitchKeys(part).length === 0 ? null : partIsOn(draft, part);
}
