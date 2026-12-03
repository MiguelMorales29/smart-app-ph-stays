import { SerwistProvider } from '@serwist/turbopack/react';
import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';

import './globals.css';
import { OfflineBanner } from '@/components/OfflineBanner';
import { PreviewRibbon } from '@/components/PreviewRibbon';
import { UpdateBar } from '@/features/install/UpdateBar';
import { StorefrontSwitchGate } from '@/components/StorefrontSwitchGate';
import { env } from '@/env';
import { shouldNoindexRoot } from '@/lib/property-server';

export function generateMetadata(): Metadata {
  return {
    // Share pictures and links resolve against the public address.
    ...(env.STOREFRONT_ORIGIN ? { metadataBase: new URL(env.STOREFRONT_ORIGIN) } : {}),
    title: 'Smart App PH · Stays and Rentals',
    ...(shouldNoindexRoot() ? { robots: { index: false, follow: false } } : {}),
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <OfflineBanner />
        <Suspense fallback={null}>
          <StorefrontSwitchGate />
        </Suspense>
        {/* PA-06: the one service worker; off in `next dev`, a new version waits for Refresh. */}
        <SerwistProvider
          swUrl="/serwist/sw.js"
          disable={process.env.NODE_ENV === 'development'}
          cacheOnNavigation={false}
          reloadOnOnline={false}
        >
          {children}
          <UpdateBar />
        </SerwistProvider>
        <PreviewRibbon />
      </body>
    </html>
  );
}
