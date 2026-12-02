import {
  appError,
  type AppError,
  manilaToday,
  propertySlugSchema,
  systemClock,
  type CalendarDate,
  type Clock,
  type PropertyView,
} from '@smartapp/core';
import type { DataSource } from '@smartapp/data';
import { getHttpDataSource } from '@smartapp/data/http';
import { cookies } from 'next/headers';
import { cache } from 'react';

import { env } from '../env';

const SWITCH_COOKIE_NAME = 'smartapp.dev.switches';

// Bounded server-side cache for read-only memory DataSource instances in dev/preview.
// Avoids rebuilding the entire demo world 3× per request (which took ~2.4s on cold previews).
const memorySourceCache = new Map<
  string,
  Promise<{ readonly source: DataSource; readonly clock: Clock }>
>();
const MAX_CACHED_MEMORY_SOURCES = 12;

export type ServerPropertyResult =
  | {
      readonly kind: 'ok';
      readonly propertyView: PropertyView;
      readonly today: CalendarDate;
    }
  | { readonly kind: 'not_found' }
  | { readonly kind: 'offline'; readonly message: string }
  | { readonly kind: 'error'; readonly code: string; readonly message: string };

export type RawSearchParams = Readonly<Record<string, string | string[] | undefined>>;

function buildSearchString(searchParams?: RawSearchParams): string {
  if (!searchParams) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === 'string') {
      params.set(key, value);
    } else if (Array.isArray(value) && typeof value[0] === 'string') {
      params.set(key, value[0]);
    }
  }
  const encoded = params.toString();
  return encoded.length > 0 ? `?${encoded}` : '';
}

interface ServerSource {
  readonly source: DataSource;
  readonly today: CalendarDate;
  /** Memory packs only: the `error` pack keeps not_found as an error state. */
  readonly errorPack: boolean;
}

/** The data source for this request: the memory demo (switch cookie and `?pack=`) or the API. */
export async function resolveServerSource(
  switchCookieValue?: string | null,
  searchParams?: RawSearchParams,
): Promise<ServerSource> {
  if (
    process.env.NEXT_PUBLIC_DATA_SOURCE === 'memory' &&
    process.env.NEXT_PUBLIC_APP_ENV !== 'production'
  ) {
    const [switches, { getDataSource }] = await Promise.all([
      import('@smartapp/data/switches'),
      import('@smartapp/data'),
    ]);
    const fromCookie =
      switches.parseSwitchStateCookie(switchCookieValue) ?? switches.createDefaultSwitchState();
    const search = buildSearchString(searchParams);
    const state = search ? switches.parseSwitchStateFromSearch(search, fromCookie) : fromCookie;
    const demoPack = switches.resolveDemoPackForScenario(state.pack);
    const clock = switches.resolveSwitchClock(state.clock);
    const today = manilaToday(clock);
    const cacheKey = [
      state.pack,
      demoPack,
      state.clock,
      today,
      state.errorCode,
      state.latencyMs,
      env.STOREFRONT_ORIGIN,
    ].join('|');

    let entry = memorySourceCache.get(cacheKey);
    if (!entry) {
      const failWith =
        state.pack === 'offline'
          ? appError('not_found', 'Offline: no network connection.', { offline: true })
          : state.pack === 'error'
            ? state.errorCode
            : undefined;
      entry = getDataSource({
        adapter: 'memory',
        pack: demoPack,
        clock,
        storefrontOrigin: env.STOREFRONT_ORIGIN,
        ...(state.pack === 'slow' ? { latencyMs: state.latencyMs } : {}),
        ...(failWith !== undefined ? { failWith } : {}),
      }).then((source) => ({ source, clock }));

      if (memorySourceCache.size >= MAX_CACHED_MEMORY_SOURCES) {
        const oldestKey = memorySourceCache.keys().next().value;
        if (oldestKey !== undefined) {
          memorySourceCache.delete(oldestKey);
        }
      }
      memorySourceCache.set(cacheKey, entry);
    }

    const { source } = await entry;
    return { source, today, errorPack: state.pack === 'error' };
  }

  const source = await getHttpDataSource({
    apiBaseUrl: env.API_BASE_URL ?? '',
  });
  return { source, today: manilaToday(systemClock), errorPack: false };
}

/** Maps a failed read to the page states (offline, not found, error). */
export function failedResult(
  error: AppError,
  errorPack: boolean,
): Exclude<ServerPropertyResult, { readonly kind: 'ok' }> {
  const details: unknown = error.details;
  if (
    typeof details === 'object' &&
    details !== null &&
    'offline' in details &&
    details.offline === true
  ) {
    return { kind: 'offline', message: error.message };
  }
  if (error.code === 'not_found' && !errorPack) {
    return { kind: 'not_found' };
  }
  return { kind: 'error', code: error.code, message: error.message };
}

/**
 * Resolves a published property for server rendering via `@smartapp/data` (`getProperty`),
 * returning structured `ok | not_found | offline | error` states so pages can render all 7 states.
 */
export async function resolveServerPropertyResult(
  slug: string,
  switchCookieValue?: string | null,
  searchParams?: RawSearchParams,
): Promise<ServerPropertyResult> {
  if (!propertySlugSchema.safeParse(slug).success) {
    return { kind: 'not_found' };
  }
  const { source, today, errorPack } = await resolveServerSource(switchCookieValue, searchParams);
  const res = await source.getProperty({ slug }, { role: 'guest' });
  if (res.ok) {
    return { kind: 'ok', propertyView: res.data, today };
  }
  return failedResult(res.error, errorPack);
}

/** The data source for this request, reading the dev switch cookie in the memory demo. */
export async function getServerSource(searchParams?: RawSearchParams): Promise<ServerSource> {
  if (
    process.env.NEXT_PUBLIC_DATA_SOURCE === 'memory' &&
    process.env.NEXT_PUBLIC_APP_ENV !== 'production'
  ) {
    const cookieStore = await cookies();
    return resolveServerSource(cookieStore.get(SWITCH_COOKIE_NAME)?.value ?? null, searchParams);
  }
  return resolveServerSource(null, searchParams);
}

/**
 * Resolves a published property for server rendering via `@smartapp/data` (`getProperty`).
 * Kept backwards-compatible for existing frames, kit views and tests.
 */
export async function resolveServerProperty(
  slug: string,
  switchCookieValue?: string | null,
): Promise<PropertyView | null> {
  const result = await resolveServerPropertyResult(slug, switchCookieValue);
  return result.kind === 'ok' ? result.propertyView : null;
}

const getCachedServerPropertyResult = cache(
  async (slug: string, serializedSearch: string): Promise<ServerPropertyResult> => {
    const parsedSearch: RawSearchParams | undefined = serializedSearch
      ? Object.fromEntries(new URLSearchParams(serializedSearch).entries())
      : undefined;

    if (
      process.env.NEXT_PUBLIC_DATA_SOURCE === 'memory' &&
      process.env.NEXT_PUBLIC_APP_ENV !== 'production'
    ) {
      const cookieStore = await cookies();
      const rawCookie = cookieStore.get(SWITCH_COOKIE_NAME)?.value ?? null;
      return resolveServerPropertyResult(slug, rawCookie, parsedSearch);
    }

    return resolveServerPropertyResult(slug, null, parsedSearch);
  },
);

export function getServerPropertyResult(
  slug: string,
  searchParams?: RawSearchParams,
): Promise<ServerPropertyResult> {
  return getCachedServerPropertyResult(slug, buildSearchString(searchParams));
}

export const getServerProperty = cache(async (slug: string): Promise<PropertyView | null> => {
  const result = await getServerPropertyResult(slug);
  return result.kind === 'ok' ? result.propertyView : null;
});

export function shouldNoindexProperty(propertyView: PropertyView | null): boolean {
  return env.APP_ENV !== 'production' || Boolean(propertyView?.account.is_demo);
}

export function shouldNoindexRoot(): boolean {
  return env.APP_ENV !== 'production';
}
