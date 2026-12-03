import { env } from '@/env';

/** The property's public address (D71): the live storefront, or this preview's storefront. */
export function publicPageUrl(slug: string): string {
  const origin = env.STOREFRONT_ORIGIN.replace(/\/$/, '') || 'https://smartapp.webserbisyo.com';
  return `${origin}/${slug}`;
}

/** "smartapp.webserbisyo.com/ulap-suites": shorter, for cards and posters. */
export function shortPageUrl(slug: string): string {
  return publicPageUrl(slug).replace(/^https?:\/\//, '');
}
