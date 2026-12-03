// The storefront's one service worker (PA-06), built by the /serwist route. Every property app shares it
// at scope "/"; each installs with its own manifest scope. Ported from the food app's worker without push
// (push is Phase 12).
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from 'serwist';
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist, StaleWhileRevalidate } from 'serwist';

import { isPrivateUrl, keepsOffline } from '../features/install/cache-rules';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const DAY = 24 * 60 * 60;

function isPageRequest(request: Request, url: URL): boolean {
  return request.headers.get('RSC') !== '1' && !url.searchParams.has('_rsc');
}

const runtimeCaching: RuntimeCaching[] = [
  { matcher: ({ url, sameOrigin }) => sameOrigin && isPrivateUrl(url), handler: new NetworkOnly() },
  {
    // Hashed file names never change, so the first copy is the right one.
    matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/_next/static/'),
    handler: new CacheFirst({
      cacheName: 'next-static',
      plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 30 * DAY })],
    }),
  },
  {
    // Property, unit and banner photos, icons and logos.
    matcher: ({ request, sameOrigin }) => sameOrigin && request.destination === 'image',
    handler: new CacheFirst({
      cacheName: 'property-images',
      plugins: [
        new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 30 * DAY, maxAgeFrom: 'last-used' }),
      ],
    }),
  },
  {
    // The saved copy opens at once and a fresh one is fetched behind it. The page hides dates, prices
    // and Reserve while offline (data-online-only), so a saved price is never shown as current.
    matcher: ({ request, url, sameOrigin }) =>
      sameOrigin && keepsOffline(url.pathname) && isPageRequest(request, url),
    handler: new StaleWhileRevalidate({
      cacheName: 'property-pages',
      matchOptions: { ignoreSearch: true },
      plugins: [new ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 7 * DAY })],
    }),
  },
  // Every other page goes to the network; one that can't load shows the offline page.
  { matcher: ({ request }) => request.mode === 'navigate', handler: new NetworkOnly() },
];

const precacheEntries = self.__SW_MANIFEST;

const serwist = new Serwist({
  // Empty in `next dev` (Serwist skips the precache there).
  ...(precacheEntries ? { precacheEntries } : {}),
  precacheOptions: { cleanupOutdatedCaches: true },
  // A new version waits until the guest taps Refresh (never reloads a page by itself).
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [{ url: '/~offline', matcher: ({ request }) => request.destination === 'document' }],
  },
});

serwist.addEventListeners();
