export const editorKeys = {
  all: ['page-editor'] as const,
  detail: (accountId: string | null) => ['page-editor', 'detail', accountId] as const,
  changes: (accountId: string | null) => ['page-editor', 'changes', accountId] as const,
};
