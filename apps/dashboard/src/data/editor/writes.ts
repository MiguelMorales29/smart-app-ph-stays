import type { PropertyPageDraft } from '@smartapp/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { propertyKeys } from '../property/keys';
import {
  createIdempotencyKey,
  requireOwnerClient,
  unwrapResult,
  useActiveDataClient,
} from '../shared';
import { editorKeys } from './keys';

export function useSavePageDraftMutation() {
  const active = useActiveDataClient();
  return useMutation({
    mutationFn: async (input: {
      readonly propertyId: string;
      readonly draft: PropertyPageDraft;
      readonly expectedDraftRev: number;
    }) => {
      const { source, session, accountId } = requireOwnerClient(active);
      return unwrapResult(
        await source.savePageDraft(
          { ...input, accountId, idempotencyKey: createIdempotencyKey('save-page-draft') },
          session,
        ),
      );
    },
  });
}

export function useDiscardPageDraftMutation() {
  const active = useActiveDataClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { readonly propertyId: string }) => {
      const { source, session, accountId } = requireOwnerClient(active);
      return unwrapResult(
        await source.discardPageDraft(
          { ...input, accountId, idempotencyKey: createIdempotencyKey('discard-page-draft') },
          session,
        ),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: propertyKeys.all }),
  });
}

export function usePublishPageMutation() {
  const active = useActiveDataClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      readonly propertyId: string;
      readonly expectedVersion: number;
    }) => {
      const { source, session, accountId } = requireOwnerClient(active);
      return unwrapResult(
        await source.publishPropertyPage(
          { ...input, accountId, idempotencyKey: createIdempotencyKey('publish-page') },
          session,
        ),
      );
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: propertyKeys.all }),
        queryClient.invalidateQueries({ queryKey: editorKeys.changes(active.accountId) }),
      ]),
  });
}
