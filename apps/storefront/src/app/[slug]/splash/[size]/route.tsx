import { parseSplashSize } from '@smartapp/core';
import { ImageResponse } from 'next/og';

import { appLook, drawableLogo, logoPicture } from '@/features/install/app-images';
import { getServerPropertyResult } from '@/lib/property-server';

interface SplashContext {
  readonly params: Promise<{ readonly slug: string; readonly size: string }>;
}

/**
 * iPhone launch pictures (layer 1 of the splash, §7a): the logo in the middle of the splash colour,
 * at the same spot as our own splash (layer 2), so nothing jumps at the hand-over.
 */
export async function GET(request: Request, { params }: SplashContext): Promise<Response> {
  const { slug, size } = await params;
  const parsed = parseSplashSize(size);
  if (!parsed) return new Response(null, { status: 404 });
  const result = await getServerPropertyResult(slug);
  if (result.kind !== 'ok') return new Response(null, { status: 404 });
  const look = appLook(result.propertyView);
  if (!look) return new Response(null, { status: 404 });
  const logo = await drawableLogo(new URL(request.url).origin, slug, look.logoSrc);
  const side = Math.min(parsed.width, parsed.height);
  return new ImageResponse(logoPicture(look, logo, side, 0.28, look.splash, undefined, true), {
    width: parsed.width,
    height: parsed.height,
  });
}
