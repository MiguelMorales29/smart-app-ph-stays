import type { AppIconName } from '@smartapp/core';

import { appLook } from '@/features/install/app-images';
import { getServerPropertyResult } from '@/lib/property-server';

interface ManifestContext {
  readonly params: Promise<{ readonly slug: string }>;
}

/**
 * Each property installs as its own app (PA-05, §7a): its name, splash colour and icons, scoped to
 * /<slug>/ so two properties on one phone stay two apps.
 */
export async function GET(_request: Request, { params }: ManifestContext): Promise<Response> {
  const { slug } = await params;
  const result = await getServerPropertyResult(slug);
  if (result.kind !== 'ok') return new Response(null, { status: 404 });
  const look = appLook(result.propertyView);
  if (!look) return new Response(null, { status: 404 });
  const icon = (name: AppIconName) => `/${slug}/icon/${name}`;
  const manifest = {
    id: `/${slug}/`,
    name: look.name,
    short_name: look.shortName,
    description: result.propertyView.page.published?.tagline ?? look.name,
    start_url: `/${slug}/?source=app`,
    scope: `/${slug}/`,
    display: 'standalone',
    orientation: 'portrait',
    lang: 'en-PH',
    // §7a rule 2: both colours are the splash colour, so the phone's launch screen and ours match.
    background_color: look.splash,
    theme_color: look.splash,
    icons: [
      { src: icon('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: icon('maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return Response.json(manifest, {
    headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' },
  });
}
