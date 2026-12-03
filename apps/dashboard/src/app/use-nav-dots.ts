import type { DashboardNavDef } from '@/app/nav-config';
import { useOwnerPropertyQuery } from '@/data/property/reads';

/** Same value, whatever the key order (the draft and the live page come from different writes). */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) => sameValue(Reflect.get(a, key), Reflect.get(b, key)));
}

/**
 * Dots on nav rows (D67): Your Smart App shows one while the page has changes guests don't see yet.
 * Kept free of the editor's code (no `@smartapp/core` editor helpers), so the app shell stays small.
 */
export function useNavDots(): (dotKey: DashboardNavDef['dotKey']) => boolean {
  const property = useOwnerPropertyQuery();
  const page = property.data?.page ?? null;
  const unpublished =
    page !== null && (page.published === null || !sameValue(page.draft, page.published));
  return (dotKey) => dotKey === 'editor_draft' && unpublished;
}
