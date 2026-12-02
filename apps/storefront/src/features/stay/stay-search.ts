import { calendarDateSchema, nightsBetween, type CalendarDate } from '@smartapp/core';

import type { RawSearchParams } from '@/lib/property-server';

/** The guest's dates and guests (D97): kept in the address so a shared link opens the same choice. */
export interface StaySearch {
  readonly checkIn: CalendarDate | null;
  readonly checkOut: CalendarDate | null;
  readonly adults: number;
  readonly children: number;
}

export const EMPTY_STAY_SEARCH: StaySearch = {
  checkIn: null,
  checkOut: null,
  adults: 2,
  children: 0,
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function count(value: string | undefined, fallback: number, min: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= 50 ? parsed : fallback;
}

/** Reads `in`, `out`, `adults` and `children`; a broken or backwards range is dropped, not guessed. */
export function parseStaySearch(params: RawSearchParams | URLSearchParams): StaySearch {
  const get = (key: string) =>
    params instanceof URLSearchParams ? (params.get(key) ?? undefined) : first(params[key]);
  const checkIn = calendarDateSchema.safeParse(get('in'));
  const checkOut = calendarDateSchema.safeParse(get('out'));
  const validRange =
    checkIn.success && checkOut.success && nightsBetween(checkIn.data, checkOut.data) > 0;
  return {
    checkIn: validRange ? checkIn.data : null,
    checkOut: validRange ? checkOut.data : null,
    adults: count(get('adults'), 2, 1),
    children: count(get('children'), 0, 0),
  };
}

export function hasStayDates(
  search: StaySearch,
): search is StaySearch & { readonly checkIn: CalendarDate; readonly checkOut: CalendarDate } {
  return search.checkIn !== null && search.checkOut !== null;
}

/** `in=…&out=…&adults=…` (children only when there are some), or '' without dates. */
export function stayQuery(search: StaySearch): string {
  if (!hasStayDates(search)) return '';
  const params = new URLSearchParams({
    in: search.checkIn,
    out: search.checkOut,
    adults: String(search.adults),
  });
  if (search.children > 0) params.set('children', String(search.children));
  return params.toString();
}

/** A link that keeps the guest's dates, e.g. the unit page or the Phase 6 booking form. */
export function withStay(href: string, search: StaySearch, extra?: Record<string, string>): string {
  const params = new URLSearchParams(stayQuery(search));
  for (const [key, value] of Object.entries(extra ?? {})) params.set(key, value);
  const query = params.toString();
  return query ? `${href}${href.includes('?') ? '&' : '?'}${query}` : href;
}

export function guestsText(search: Pick<StaySearch, 'adults' | 'children'>): string {
  const total = search.adults + search.children;
  return `${total} ${total === 1 ? 'guest' : 'guests'}`;
}
