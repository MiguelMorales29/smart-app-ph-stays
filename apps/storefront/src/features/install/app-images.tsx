import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  contrastRatio,
  nameInitials,
  oklchToHex,
  parseOklch,
  propertyPalette,
  type PropertyView,
} from '@smartapp/core';
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { normalizeMediaSrc } from '../property/media-src';

/** Manifests and drawn pictures need plain hex colours; the palette is OKLCH. */
export function plainColour(value: string): string {
  const parsed = parseOklch(value);
  return parsed ? oklchToHex(parsed) : value;
}

export interface AppLook {
  readonly name: string;
  readonly shortName: string;
  readonly splash: string;
  /** Page colour or page text colour, whichever reads better on the splash (name and tagline). */
  readonly splashText: string;
  readonly page: string;
  readonly brand: string;
  readonly brandText: string;
  readonly initials: string;
  readonly logoSrc: string | null;
  readonly showName: boolean;
  readonly tagline: string | null;
}

/** What the installed app looks like (feature blueprint §7a "Splash and app icon"). */
export function appLook(view: PropertyView): AppLook | null {
  const published = view.page.published;
  if (!published) return null;
  const palette = propertyPalette(published.look);
  const splash = plainColour(published.install.splashColor);
  const page = plainColour(palette.property60);
  const pageText = plainColour(palette.page.foreground);
  return {
    name: view.property.name,
    shortName: published.install.homeScreenName,
    splash,
    splashText: contrastRatio(splash, page) >= contrastRatio(splash, pageText) ? page : pageText,
    page,
    brand: plainColour(palette.property10),
    brandText: plainColour(palette.property10Foreground),
    initials: nameInitials(view.property.name),
    logoSrc: view.page_media.logo ? normalizeMediaSrc(view.page_media.logo.url) : null,
    showName: published.install.showName,
    tagline: published.install.showTagline ? (published.tagline ?? null) : null,
  };
}

/**
 * The logo as a data URL the image renderer can draw (PNG, JPEG or SVG), or null for initials.
 * Demo brands use their ready-made SVG symbol; WebP uploads fall back to initials until the API
 * stores a PNG copy (Phase 12).
 */
export async function drawableLogo(
  origin: string,
  slug: string,
  logoSrc: string | null,
): Promise<string | null> {
  try {
    const symbol = await readFile(
      join(process.cwd(), 'public', 'demo-media', slug, 'brand', 'logo-symbol.svg'),
    );
    return `data:image/svg+xml;base64,${symbol.toString('base64')}`;
  } catch {
    // Not a demo brand with a symbol file: try the uploaded logo.
  }
  if (!logoSrc) return null;
  try {
    const response = await fetch(new URL(logoSrc, origin));
    const type = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
    if (!response.ok || !['image/png', 'image/jpeg', 'image/svg+xml'].includes(type)) return null;
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

/** The logo (or initials) centred on a colour, at `scale` of the shortest side. */
export function logoPicture(
  look: AppLook,
  logo: string | null,
  side: number,
  scale: number,
  background: string,
  below?: ReactNode,
  tile = false,
): ReactElement {
  const box: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    backgroundColor: background,
  };
  const logoSide = Math.round(side * scale);
  return (
    <div style={box}>
      {logo && tile ? (
        // A logo drawn in the brand colour vanishes on a splash of the same colour, so the splash
        // sets it on a page-coloured tile, like the app icon on the home screen.
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: logoSide,
            height: logoSide,
            borderRadius: Math.round(logoSide * 0.22),
            backgroundColor: look.page,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo}
            width={Math.round(logoSide * 0.7)}
            height={Math.round(logoSide * 0.7)}
            alt=""
          />
        </div>
      ) : logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} width={logoSide} height={logoSide} alt="" />
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: logoSide,
            height: logoSide,
            borderRadius: Math.round(logoSide * 0.22),
            backgroundColor: look.brand,
            color: look.brandText,
            fontSize: Math.round(logoSide * 0.42),
            fontWeight: 700,
          }}
        >
          {look.initials}
        </div>
      )}
      {below}
    </div>
  );
}
