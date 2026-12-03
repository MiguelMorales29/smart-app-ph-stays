import { appIconSpec } from '@smartapp/core';
import { ImageResponse } from 'next/og';

import { appLook, drawableLogo, logoPicture } from '@/features/install/app-images';
import { getServerPropertyResult } from '@/lib/property-server';

interface IconContext {
  readonly params: Promise<{ readonly slug: string; readonly name: string }>;
}

/**
 * App icons (§7a rule 7): the logo on the splash colour, never see-through (iPhones show that as
 * black); initials when there is no logo; the maskable one keeps the logo in the safe zone.
 */
export async function GET(request: Request, { params }: IconContext): Promise<Response> {
  const { slug, name } = await params;
  const spec = appIconSpec(name);
  if (!spec) return new Response(null, { status: 404 });
  const result = await getServerPropertyResult(slug);
  if (result.kind !== 'ok') return new Response(null, { status: 404 });
  const look = appLook(result.propertyView);
  if (!look) return new Response(null, { status: 404 });
  const logo = await drawableLogo(new URL(request.url).origin, slug, look.logoSrc);
  return new ImageResponse(logoPicture(look, logo, spec.size, spec.logoScale, look.splash), {
    width: spec.size,
    height: spec.size,
  });
}
