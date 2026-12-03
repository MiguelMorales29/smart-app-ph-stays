import { ImageResponse } from 'next/og';

import { appLook, drawableLogo } from '@/features/install/app-images';
import { shareCard } from '@/features/install/share-card';
import { formatUnitCardPrice, unitFactsLine } from '@/features/property/property-rules';
import { getServerPropertyResult, getServerSource } from '@/lib/property-server';

interface OgContext {
  readonly params: Promise<{ readonly slug: string; readonly unit: string }>;
}

/** A unit's share picture (PA-08): the unit's name, facts and price on the property's card. */
export async function GET(request: Request, { params }: OgContext): Promise<Response> {
  const { slug, unit } = await params;
  const result = await getServerPropertyResult(slug);
  if (result.kind !== 'ok') return new Response(null, { status: 404 });
  const look = appLook(result.propertyView);
  if (!look) return new Response(null, { status: 404 });
  const { source } = await getServerSource();
  const res = await source.getPublicUnit({ slug, unitSlug: unit }, { role: 'guest' });
  if (!res.ok) return new Response(null, { status: 404 });
  const logo = await drawableLogo(new URL(request.url).origin, slug, look.logoSrc);
  return new ImageResponse(
    shareCard(look, logo, {
      title: res.data.unit.name,
      line: unitFactsLine(res.data.unit),
      price: formatUnitCardPrice(res.data.unit),
      footer: `smartapp.webserbisyo.com/${slug}`,
    }),
    { width: 1200, height: 630 },
  );
}
