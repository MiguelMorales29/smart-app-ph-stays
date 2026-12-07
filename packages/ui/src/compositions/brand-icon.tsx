import { useId, type ReactNode } from 'react';
import {
  GlobeIcon,
  LandmarkIcon,
  MailIcon,
  MessageSquareTextIcon,
  PhoneIcon,
  QrCodeIcon,
  WalletIcon,
  type LucideIcon,
} from 'lucide-react';
import { siGoogle, siGooglemaps, siInstagram, siTiktok, siViber, siWhatsapp } from 'simple-icons';
import { cn } from '@smartapp/ui/lib/utils';

/**
 * Brand marks (R-4, D94, R-5a, D107): the one place every app gets a service's logo, used only to
 * say which service a link or payment method is. TRADEMARKS.md lists every mark and its source.
 *
 * - GCash, Maya, Messenger, Facebook: the full-colour files Lex supplied (8 Dec 2026, from
 *   card-logo.com), kept unaltered in `src/assets/brands/` and inlined here path for path. Only
 *   file clean-up was done (editor ids, and clip paths that cut nothing, removed).
 * - Google, Google Maps, Viber, WhatsApp, Instagram, TikTok: simple-icons 16.36.0 (CC0-1.0), one
 *   colour each, imported from the package as is.
 * - Phone, SMS, email, website, bank, QR Ph: Lucide, because they are not brands.
 */
export type Brand =
  | 'messenger'
  | 'facebook'
  | 'google'
  | 'google_maps'
  | 'viber'
  | 'whatsapp'
  | 'instagram'
  | 'tiktok'
  | 'gcash'
  | 'maya'
  | 'bank'
  | 'qr_ph'
  | 'phone'
  | 'sms'
  | 'email'
  | 'website';

/** The written name of each mark, for labels and screen readers. */
export const BRAND_NAME: Record<Brand, string> = {
  messenger: 'Messenger',
  facebook: 'Facebook',
  google: 'Google',
  google_maps: 'Google Maps',
  viber: 'Viber',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  gcash: 'GCash',
  maya: 'Maya',
  bank: 'Bank',
  qr_ph: 'QR Ph',
  phone: 'Phone',
  sms: 'Text message',
  email: 'Email',
  website: 'Website',
};

// The brands' own colours. Each line is a literal colour on purpose (D94).
const COLOR = {
  messenger: '#0866FF', // brand-guard-ignore: Messenger's own colour (Lex's file)
  facebook: '#0866FF', // brand-guard-ignore: Facebook's own colour (Lex's file)
  facebookF: '#FFFFFF', // brand-guard-ignore: the white "f" inside Facebook's mark (Lex's file)
  gcashDeep: '#002CB9', // brand-guard-ignore: GCash's own colour (Lex's file)
  gcashBlue: '#007CFF', // brand-guard-ignore: GCash's own colour (Lex's file)
  gcashSky: '#6FBBF8', // brand-guard-ignore: GCash's own colour (Lex's file)
  maya: '#00B463', // brand-guard-ignore: Maya's own colour (Lex's file)
} as const;

interface SimpleIcon {
  /** The brand's hex from simple-icons, without "#"; `null` follows the text colour. */
  readonly hex: string | null;
  readonly path: string;
}

// simple-icons 16.36.0, imported as is, in the colour simple-icons lists for each brand.
const SIMPLE_ICONS: Partial<Record<Brand, SimpleIcon>> = {
  google: { hex: siGoogle.hex, path: siGoogle.path },
  google_maps: { hex: siGooglemaps.hex, path: siGooglemaps.path },
  viber: { hex: siViber.hex, path: siViber.path },
  whatsapp: { hex: siWhatsapp.hex, path: siWhatsapp.path },
  instagram: { hex: siInstagram.hex, path: siInstagram.path },
  // TikTok's colour is black, so it follows the text colour and stays visible in dark mode.
  tiktok: { hex: null, path: siTiktok.path },
};

function MessengerMark({ className }: { readonly className: string }) {
  return (
    <svg
      viewBox="-0.48 -0.48 24.96 24.96"
      fill={COLOR.messenger}
      className={className}
      aria-hidden="true"
    >
      <path d="M12 0C5.24 0 0 4.952 0 11.64c0 3.499 1.434 6.521 3.769 8.61a.96.96 0 0 1 .323.683l.065 2.135a.96.96 0 0 0 1.347.85l2.381-1.053a.96.96 0 0 1 .641-.046A13 13 0 0 0 12 23.28c6.76 0 12-4.952 12-11.64S18.76 0 12 0m6.806 7.44c.522-.03.971.567.63 1.094l-4.178 6.457a.707.707 0 0 1-.977.208l-3.87-2.504a.44.44 0 0 0-.49.007l-4.363 3.01c-.637.438-1.415-.317-.995-.966l4.179-6.457a.706.706 0 0 1 .977-.21l3.87 2.505c.15.097.344.094.491-.007l4.362-3.008a.7.7 0 0 1 .364-.13" />
    </svg>
  );
}

function FacebookMark({ className }: { readonly className: string }) {
  return (
    <svg viewBox="-13.32 -13.32 692.64 690.64" className={className} aria-hidden="true">
      <g transform="matrix(1.3333333,0,0,-1.3333333,-133.33333,799.99999)">
        <g transform="translate(600,350)">
          <path
            fill={COLOR.facebook}
            d="m 0,0 c 0,138.071 -111.929,250 -250,250 -138.071,0 -250,-111.929 -250,-250 0,-117.245 80.715,-215.622 189.606,-242.638 v 166.242 h -51.552 V 0 h 51.552 v 32.919 c 0,85.092 38.508,124.532 122.048,124.532 15.838,0 43.167,-3.105 54.347,-6.211 V 81.986 c -5.901,0.621 -16.149,0.932 -28.882,0.932 -40.993,0 -56.832,-15.528 -56.832,-55.9 V 0 h 81.659 l -14.028,-76.396 h -67.631 V -248.169 C -95.927,-233.218 0,-127.818 0,0"
          />
        </g>
        <g transform="translate(447.9175,273.6036)">
          <path
            fill={COLOR.facebookF}
            d="M 0,0 14.029,76.396 H -67.63 v 27.019 c 0,40.372 15.838,55.899 56.831,55.899 12.733,0 22.981,-0.31 28.882,-0.931 v 69.253 c -11.18,3.106 -38.509,6.212 -54.347,6.212 -83.539,0 -122.048,-39.441 -122.048,-124.533 V 76.396 h -51.552 V 0 h 51.552 v -166.242 c 19.343,-4.798 39.568,-7.362 60.394,-7.362 10.254,0 20.358,0.632 30.288,1.831 L -67.63,0 Z"
          />
        </g>
      </g>
    </svg>
  );
}

function GcashMark({ className }: { readonly className: string }) {
  return (
    <svg viewBox="9.61 3.61 19.72 16.76" className={className} aria-hidden="true">
      <path
        fill={COLOR.gcashDeep}
        fillRule="evenodd"
        clipRule="evenodd"
        d="M22.873 11.431a.933.933 0 0 0-.535-.336c-.12-.027-.246-.017-.37-.019-1.015-.001-2.029.002-3.044.003a.916.916 0 0 0-.536.177.917.917 0 0 0-.364.565.924.924 0 0 0 .71 1.09c.142.03.288.02.432.022.636-.004 1.274-.004 1.91-.002-.012.056-.031.11-.052.164a3.227 3.227 0 0 1-1.131 1.503 3.198 3.198 0 0 1-4.263-.442 3.222 3.222 0 0 1-.717-1.288 3.215 3.215 0 0 1 .66-2.965 3.209 3.209 0 0 1 2.663-1.106c.52.036 1.033.202 1.475.48a.923.923 0 0 0 .725.113.949.949 0 0 0 .54-.379.894.894 0 0 0 .156-.504.907.907 0 0 0-.297-.692c-.076-.072-.168-.124-.257-.178a5.021 5.021 0 0 0-2.633-.697 5.147 5.147 0 0 0-1.736.313 4.92 4.92 0 0 0-1.307.723 5.016 5.016 0 0 0-1.682 2.34 5.163 5.163 0 0 0-.007 3.321 5.088 5.088 0 0 0 2.811 3.023 5.06 5.06 0 0 0 5.208-.76 5.083 5.083 0 0 0 1.33-1.691c.333-.681.506-1.44.507-2.2a.927.927 0 0 0-.196-.578Z"
      />
      <path
        fill={COLOR.gcashBlue}
        fillRule="evenodd"
        clipRule="evenodd"
        d="M23.206 17.33a.945.945 0 0 0-.754-.632.908.908 0 0 0-.653.157c-.166.124-.332.251-.51.358a6.072 6.072 0 0 1-2.255.864c-.45.08-.91.097-1.367.078a6.248 6.248 0 0 1-1.577-.292 6.153 6.153 0 0 1-2.273-1.338 6.242 6.242 0 0 1-1.376-1.86 6.157 6.157 0 0 1-.597-2.921c.031-.8.22-1.593.556-2.32.096-.198.192-.397.31-.584a5.853 5.853 0 0 1 .785-1.04c.069-.083.152-.154.226-.233a6.21 6.21 0 0 1 2.002-1.296 6.208 6.208 0 0 1 4.694.055c.432.186.843.42 1.221.698.105.073.201.163.322.211a.925.925 0 0 0 .607.047.91.91 0 0 0 .678-.89.91.91 0 0 0-.199-.57 1.349 1.349 0 0 0-.25-.222 7.94 7.94 0 0 0-5.1-1.594 7.905 7.905 0 0 0-4.019 1.259c-.165.102-.32.22-.477.333a7.48 7.48 0 0 0-.821.713 7.973 7.973 0 0 0-1.703 2.462 7.97 7.97 0 0 0-.67 2.923 7.737 7.737 0 0 0 .144 1.84 8.005 8.005 0 0 0 3.342 5.077 7.915 7.915 0 0 0 4.574 1.386c.46 0 .922-.043 1.375-.126a7.886 7.886 0 0 0 3.417-1.512.924.924 0 0 0 .301-.352.927.927 0 0 0 .047-.678Z"
      />
      <path
        fill={COLOR.gcashSky}
        fillRule="evenodd"
        clipRule="evenodd"
        d="M25.943 11.02a7.968 7.968 0 0 0-.646-2.314.927.927 0 0 0-.98-.57.913.913 0 0 0-.69.482.933.933 0 0 0-.071.68c.03.104.084.2.123.3a6.192 6.192 0 0 1-.049 4.918c-.026.063-.058.125-.076.192a.914.914 0 0 0 .855 1.173.922.922 0 0 0 .848-.498 7.938 7.938 0 0 0 .667-2.255 8.317 8.317 0 0 0 .02-2.109Z"
      />
      <path
        fill={COLOR.gcashSky}
        fillRule="evenodd"
        clipRule="evenodd"
        d="M28.87 10.523c-.16-1.214-.534-2.4-1.09-3.493a.916.916 0 0 0-1.667.088.937.937 0 0 0 .04.768c.048.086.088.177.132.266a9.21 9.21 0 0 1 .767 5.052 9.037 9.037 0 0 1-.916 2.948.935.935 0 0 0-.032.723.919.919 0 0 0 1.548.288c.085-.1.145-.216.2-.334a10.915 10.915 0 0 0 1.113-4.566 10.875 10.875 0 0 0-.096-1.74Z"
      />
    </svg>
  );
}

function MayaMark({ className }: { readonly className: string }) {
  // Maya's file clips its paths to its own box; the clip keeps a unique id per mark on the page.
  const clipId = `maya-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="3.39 7.38 31.3 9.87" fill="none" className={className} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path transform="translate(4 8)" d="M0 0h30.13v8.663H0z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`} fill={COLOR.maya}>
        <path d="M10.65 8c-.693 0-1.36.271-1.856.756l.256.511-.108.089a2.69 2.69 0 00-2.295-1.345C5.184 8.01 4 9.29 4 10.793v3.228a.196.196 0 00.207.207h1.06a.194.194 0 00.197-.196v-3.274c0-.746.452-1.346 1.221-1.346.718 0 1.232.539 1.232 1.332v2.69a.196.196 0 00.194.21h1.014a.197.197 0 00.194-.21v-2.69a1.245 1.245 0 011.256-1.332c.77 0 1.198.611 1.198 1.346v3.269a.205.205 0 00.207.196h1.05a.195.195 0 00.194-.126.195.195 0 00.012-.081v-3.229C13.236 9.281 12.101 8 10.651 8zm9.495.121h-.963a.194.194 0 00-.207.196v.132l.341.538-.094.092a3.054 3.054 0 00-2.287-1.076 3.172 3.172 0 100 6.344 3.067 3.067 0 002.3-1.076l.082.064-.342.56v.123a.203.203 0 00.207.208h.963a.198.198 0 00.207-.208v-5.7a.188.188 0 00-.207-.197zm-3.21 4.856a1.805 1.805 0 110-3.61 1.805 1.805 0 010 3.61zM33.92 8.121h-.963a.194.194 0 00-.207.196v.132l.342.538-.095.092a3.053 3.053 0 00-2.287-1.076 3.172 3.172 0 100 6.344 3.068 3.068 0 002.3-1.076l.082.064-.342.56v.123a.205.205 0 00.207.208h.963a.198.198 0 00.207-.208v-5.7a.188.188 0 00-.207-.197zm-3.21 4.856a1.805 1.805 0 110-3.61 1.805 1.805 0 010 3.61zm-3.963-4.856h-.973c-.16 0-.245.086-.245.17v2.978a1.48 1.48 0 01-1.55 1.574c-.866 0-1.426-.646-1.426-1.574V8.29c0-.084-.134-.17-.22-.17h-1.077a.186.186 0 00-.17.17v2.959a2.927 2.927 0 002.88 2.96 3.03 3.03 0 002.007-.76l.056.052-.441.597v.24c0 .61-.915.952-1.45.952h-.342a.207.207 0 00-.22.196v.974a.215.215 0 00.22.197h.342c1.633 0 2.83-.953 2.83-2.747V8.29a.2.2 0 00-.22-.17z" />
      </g>
    </svg>
  );
}

const MULTI_COLOUR: Partial<Record<Brand, (props: { readonly className: string }) => ReactNode>> = {
  messenger: MessengerMark,
  facebook: FacebookMark,
  gcash: GcashMark,
  maya: MayaMark,
};

const LUCIDE: Partial<Record<Brand, LucideIcon>> = {
  bank: LandmarkIcon,
  qr_ph: QrCodeIcon,
  phone: PhoneIcon,
  sms: MessageSquareTextIcon,
  email: MailIcon,
  website: GlobeIcon,
};

/**
 * Coloured logos sit on white in both modes, as brand guides ask, so dark blues like GCash's stay
 * readable in dark mode. Marks that follow the text colour (TikTok, Lucide icons) keep the card tile.
 */
const LOGO_SURFACE = 'bg-[#FFFFFF]'; // brand-guard-ignore: brand logos need a white backdrop
/** Logos too dark to read on a dark page when shown without a tile. */
const NEEDS_BACKDROP: ReadonlySet<Brand> = new Set(['gcash']);

/** Wordmarks are wide, so they get the width of their space instead of a square. */
const WORDMARK: ReadonlySet<Brand> = new Set(['maya']);

const SIZE = {
  xs: { tile: 'size-6', glyph: 'size-3.5', wide: 'h-2.5 w-5' },
  sm: { tile: 'size-8', glyph: 'size-4', wide: 'h-3 w-6' },
  md: { tile: 'size-10', glyph: 'size-5', wide: 'h-3.5 w-8' },
} as const;

/**
 * A brand's mark in a round tile (`tile`) or on its own. `label` is the name read by screen
 * readers when the mark stands alone; next to the brand's written name, leave it empty.
 * Every brand has a mark: services that are not brands (phone, bank) get their Lucide icon.
 */
export function BrandIcon({
  brand,
  label,
  size = 'md',
  tile = true,
  className,
}: {
  readonly brand: Brand;
  readonly label?: string | undefined;
  readonly size?: keyof typeof SIZE | undefined;
  readonly tile?: boolean | undefined;
  readonly className?: string | undefined;
}) {
  const sizes = SIZE[size];
  const glyphClass = WORDMARK.has(brand) ? sizes.wide : sizes.glyph;
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };

  const Multi = MULTI_COLOUR[brand];
  const simple = SIMPLE_ICONS[brand];
  const Lucide = LUCIDE[brand] ?? WalletIcon;
  const coloured = Boolean(Multi) || Boolean(simple?.hex);

  let glyph: ReactNode;
  if (Multi) {
    glyph = <Multi className={cn(glyphClass, 'shrink-0')} />;
  } else if (simple) {
    glyph = (
      <svg
        viewBox="0 0 24 24"
        className={cn(glyphClass, 'shrink-0')}
        fill={simple.hex ? `#${simple.hex}` : 'currentColor'}
        aria-hidden="true"
      >
        <path d={simple.path} />
      </svg>
    );
  } else {
    glyph = <Lucide aria-hidden="true" className={cn(glyphClass, 'shrink-0')} />;
  }

  if (!tile) {
    return (
      <span
        data-slot="brand-icon"
        data-brand={brand}
        className={cn(
          'inline-flex shrink-0',
          NEEDS_BACKDROP.has(brand) && cn(LOGO_SURFACE, 'rounded-sm p-px'),
          className,
        )}
        {...a11y}
      >
        {glyph}
      </span>
    );
  }
  return (
    <span
      data-slot="brand-icon"
      data-brand={brand}
      className={cn(
        'grid shrink-0 place-items-center rounded-full border border-border text-muted-foreground',
        coloured ? LOGO_SURFACE : 'bg-card',
        sizes.tile,
        className,
      )}
      {...a11y}
    >
      {glyph}
    </span>
  );
}
