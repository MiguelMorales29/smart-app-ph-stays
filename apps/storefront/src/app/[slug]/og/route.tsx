import { ImageResponse } from 'next/og';

import { appLook, drawableLogo } from '@/features/install/app-images';
import { shareCard } from '@/features/install/share-card';
import { computeStartingPrice, formatAreaLabel } from '@/features/property/property-rules';
import { getServerPropertyResult } from '@/lib/property-server';

interface OgContext {
  readonly params: Promise<{ readonly slug: string }>;
}

/** The property's share picture (PA-08): logo, name, tagline or area, starting price. */
export async function GET(request: Request, { params }: OgContext): Promise<Response> {
  const { slug } = await params;
  const result = await getServerPropertyResult(slug);
  if (result.kind !== 'ok') return new Response(null, { status: 404 });
  const view = result.propertyView;
  const look = appLook(view);
  if (!look) return new Response(null, { status: 404 });
  const logo = await drawableLogo(new URL(request.url).origin, slug, look.logoSrc);
  const price = computeStartingPrice(view.units);
  return new ImageResponse(
    shareCard(look, logo, {
      title: view.page.published?.tagline ?? view.property.name,
      line: formatAreaLabel(view.property),
      price: price?.formatted ?? null,
      footer: `smartapp.webserbisyo.com/${slug}`,
    }),
    { width: 1200, height: 630 },
  );
}
