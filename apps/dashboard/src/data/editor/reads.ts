import { useQuery } from '@tanstack/react-query';

import { requireOwnerClient, unwrapResult, useActiveDataClient } from '../shared';
import { editorKeys } from './keys';

/** Your Smart App (P5-5): the draft, what is live, the version numbers and the page as guests see it. */
export function usePageEditorQuery() {
  const active = useActiveDataClient();
  return useQuery({
    queryKey: editorKeys.detail(active.accountId),
    enabled: active.isOwnerReady,
    // The editor keeps its own copy while the owner works; a background refetch would fight it.
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const { source, session, accountId } = requireOwnerClient(active);
      return unwrapResult(await source.getPageEditor({ accountId }, session));
    },
  });
}
