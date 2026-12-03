import { env } from '@/env';

/** The storefront this dashboard talks to: the configured one, the local one in dev, or the live one. */
export function storefrontOrigin(): string {
  const configured = env.STOREFRONT_ORIGIN.replace(/\/$/, '');
  if (configured) return configured;
  return import.meta.env.DEV ? 'http://localhost:3100' : 'https://smartapp.webserbisyo.com';
}

/** The property's public address (D71): the live storefront, or this preview's storefront. */
export function publicPageUrl(slug: string): string {
  return `${storefrontOrigin()}/${slug}`;
}

/** "smartapp.webserbisyo.com/ulap-suites": shorter, for cards and posters. */
export function shortPageUrl(slug: string): string {
  return publicPageUrl(slug).replace(/^https?:\/\//, '');
}
