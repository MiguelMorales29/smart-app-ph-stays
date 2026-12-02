'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useTransition } from 'react';

import { parseStaySearch, stayQuery, type StaySearch } from './stay-search';

const STAY_KEYS = ['in', 'out', 'adults', 'children', 'dates'];

/**
 * The guest's dates and guests from the address (D97). Changing them replaces the address without
 * scrolling, and the server renders the matching prices; `pending` is true while that happens.
 */
export function useStaySearch() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const search = parseStaySearch(new URLSearchParams(params.toString()));

  const replace = useCallback(
    (next: StaySearch | null, hash?: string) => {
      const kept = new URLSearchParams(params.toString());
      for (const key of STAY_KEYS) kept.delete(key);
      if (next) {
        for (const [key, value] of new URLSearchParams(stayQuery(next))) kept.set(key, value);
      }
      const query = kept.toString();
      startTransition(() => {
        router.replace(`${pathname}${query ? `?${query}` : ''}${hash ?? ''}`, { scroll: false });
      });
    },
    [params, pathname, router],
  );

  return { search, setSearch: replace, pending };
}

/**
 * Where "Check dates" goes on a multi-unit property (D97): the dates sheet on the property page,
 * keeping any dates already picked. From another page it opens the property page with the sheet.
 */
export function useDatesOpenHref(slug: string): string {
  const params = useSearchParams();
  const pathname = usePathname();
  const next = new URLSearchParams(params.toString());
  next.set('dates', 'open');
  return pathname === `/${slug}` ? `?${next.toString()}` : `/${slug}?${next.toString()}`;
}
