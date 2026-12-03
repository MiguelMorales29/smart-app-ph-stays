import { IOS_SCREENS, splashMedia, splashSizeName } from '@smartapp/core';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

import { PropertyTheme } from '@smartapp/ui/compositions/property-theme';

import { appLook } from '@/features/install/app-images';
import { AppSplash } from '@/features/install/AppSplash';
import { PropertyLoadingSkeleton } from '@/features/property/components/PropertyStateView';
import {
  getServerProperty,
  getServerPropertyResult,
  shouldNoindexProperty,
} from '@/lib/property-server';

interface PropertyLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly slug: string }>;
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const propertyView = await getServerProperty(slug);

  if (!propertyView || !propertyView.page.published) {
    return {
      title: 'Property not found · Smart App PH',
      robots: { index: false, follow: false },
    };
  }

  const published = propertyView.page.published;
  const title = published.seo.title?.trim() || `${propertyView.property.name} · Smart App PH`;
  const description =
    published.seo.description?.trim() ||
    published.tagline?.trim() ||
    propertyView.property.tagline?.trim() ||
    undefined;

  const look = appLook(propertyView);
  return {
    title,
    ...(description ? { description } : {}),
    // PA-05: each property installs as its own app (manifest, icon, iPhone launch pictures).
    manifest: `/${slug}/manifest.webmanifest`,
    // PA-08: the share picture (logo, name, area, price), 1200 × 630.
    openGraph: {
      title,
      ...(description ? { description } : {}),
      images: [{ url: `/${slug}/og`, width: 1200, height: 630 }],
    },
    icons: { apple: `/${slug}/icon/apple-180.png` },
    appleWebApp: {
      capable: true,
      title: look?.shortName ?? propertyView.property.name,
      statusBarStyle: 'default',
      startupImage: IOS_SCREENS.map((screen) => ({
        url: `/${slug}/splash/${splashSizeName(screen)}`,
        media: splashMedia(screen),
      })),
    },
    ...(shouldNoindexProperty(propertyView) || published.seo.hideFromSearch
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

async function PropertyThemeBoundary({
  params,
  children,
}: {
  readonly params: Promise<{ readonly slug: string }>;
  readonly children: ReactNode;
}) {
  const { slug } = await params;
  const result = await getServerPropertyResult(slug);

  if (result.kind === 'error' || result.kind === 'offline') {
    return <>{children}</>;
  }

  if (result.kind === 'not_found' || !result.propertyView.page.published) {
    // In memory dev/preview mode, allow the page to inspect `?pack=` query overrides (e.g. `?pack=qa`).
    if (
      process.env.NEXT_PUBLIC_DATA_SOURCE === 'memory' &&
      process.env.NEXT_PUBLIC_APP_ENV !== 'production'
    ) {
      return <>{children}</>;
    }
    notFound();
  }

  const { look } = result.propertyView.page.published;
  const app = appLook(result.propertyView);

  return (
    <PropertyTheme
      brandColor={look.brandColor}
      pageColor={look.pageColor}
      cardColor={look.cardColor}
      accentColor={look.accentColor}
      fontPair={look.fontPair}
      logoShape={look.logoShape}
      withPortals
    >
      {/* The status bar matches the page, so it never changes colour between splash and page. */}
      {app ? <meta name="theme-color" content={app.page} /> : null}
      {app ? (
        <AppSplash
          colour={app.splash}
          textColour={app.splashText}
          tileColour={app.page}
          logoSrc={app.logoSrc}
          initials={app.initials}
          name={app.showName ? app.shortName : null}
          tagline={app.tagline}
          brand={app.brand}
          brandText={app.brandText}
        />
      ) : null}
      {children}
    </PropertyTheme>
  );
}

export default function PropertyLayout({ children, params }: PropertyLayoutProps) {
  return (
    <Suspense fallback={<PropertyLoadingSkeleton />}>
      <PropertyThemeBoundary params={params}>{children}</PropertyThemeBoundary>
    </Suspense>
  );
}
