/** iPhone launch pictures (layer 1 of the splash, feature blueprint §7a): one per screen, portrait. */
export interface IosScreen {
  /** CSS points. */
  readonly width: number;
  readonly height: number;
  readonly ratio: 2 | 3;
}

export const IOS_SCREENS: readonly IosScreen[] = [
  { width: 440, height: 956, ratio: 3 }, // 16 Pro Max, 17 Pro Max
  { width: 402, height: 874, ratio: 3 }, // 16 Pro, 17 Pro, 17
  { width: 430, height: 932, ratio: 3 }, // 14 Pro Max to 16 Plus
  { width: 393, height: 852, ratio: 3 }, // 14 Pro to 16, 16e
  { width: 428, height: 926, ratio: 3 }, // 12 Pro Max to 14 Plus
  { width: 390, height: 844, ratio: 3 }, // 12 to 14
  { width: 375, height: 812, ratio: 3 }, // X to 13 mini
  { width: 414, height: 896, ratio: 3 }, // XS Max, 11 Pro Max
  { width: 414, height: 896, ratio: 2 }, // XR, 11
  { width: 375, height: 667, ratio: 2 }, // SE
];

/** "1290x2796": the pixel size in the launch picture's address. */
export function splashSizeName(screen: IosScreen): string {
  return `${screen.width * screen.ratio}x${screen.height * screen.ratio}`;
}

/** The media query Safari matches before it shows a launch picture. */
export function splashMedia(screen: IosScreen): string {
  return `(device-width: ${screen.width}px) and (device-height: ${screen.height}px) and (-webkit-device-pixel-ratio: ${screen.ratio}) and (orientation: portrait)`;
}

/** Reads "1290x2796" back, or null for a size we don't draw. */
export function parseSplashSize(
  name: string,
): { readonly width: number; readonly height: number } | null {
  const match = /^(\d{3,4})x(\d{3,4})$/.exec(name);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  return IOS_SCREENS.some((s) => s.width * s.ratio === width && s.height * s.ratio === height)
    ? { width, height }
    : null;
}

export const APP_ICON_NAMES = [
  'icon-192.png',
  'icon-512.png',
  'maskable-512.png',
  'apple-180.png',
] as const;
export type AppIconName = (typeof APP_ICON_NAMES)[number];

/** Size and safe area for each icon: maskable icons keep the logo inside the middle 80 % (§7a rule 7). */
export function appIconSpec(
  name: string,
): { readonly size: number; readonly logoScale: number } | null {
  switch (name) {
    case 'icon-192.png':
      return { size: 192, logoScale: 0.72 };
    case 'icon-512.png':
      return { size: 512, logoScale: 0.72 };
    case 'maskable-512.png':
      return { size: 512, logoScale: 0.56 };
    case 'apple-180.png':
      return { size: 180, logoScale: 0.72 };
    default:
      return null;
  }
}

/** Up to two initials for a property without a logo ("Ulap Suites" → "US"). */
export function nameInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word));
  const letters = words.slice(0, 2).map((word) => [...word][0] ?? '');
  return letters.join('').toUpperCase() || '?';
}
