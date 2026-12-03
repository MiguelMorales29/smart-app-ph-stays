import { sameDraft } from '@smartapp/core';

import type { DashboardNavDef } from '@/app/nav-config';
import { useOwnerPropertyQuery } from '@/data';

/** Dots on nav rows (D67): Your Smart App shows one while the page has changes guests don't see yet. */
export function useNavDots(): (dotKey: DashboardNavDef['dotKey']) => boolean {
  const property = useOwnerPropertyQuery();
  const page = property.data?.page ?? null;
  const unpublished =
    page !== null && (page.published === null || !sameDraft(page.draft, page.published));
  return (dotKey) => dotKey === 'editor_draft' && unpublished;
}
