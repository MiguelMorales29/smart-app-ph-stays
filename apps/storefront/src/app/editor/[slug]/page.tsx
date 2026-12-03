import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PreviewApp } from '@/features/preview/PreviewApp';
import { getServerSource, type RawSearchParams } from '@/lib/property-server';

interface EditorPreviewPageProps {
  readonly params: Promise<{ readonly slug: string }>;
  readonly searchParams: Promise<RawSearchParams>;
}

// Never in search results; next.config.ts also stops any page but the dashboard framing it.
export const metadata: Metadata = {
  title: 'Your Smart App preview',
  robots: { index: false, follow: false },
};

async function PreviewContent({ searchParams }: EditorPreviewPageProps) {
  const { today } = await getServerSource(await searchParams);
  return <PreviewApp today={today} />;
}

/**
 * Your Smart App preview (P5-5): outside the property layout, so a page that is not live yet has a
 * preview too. The dashboard sends the page with the draft over postMessage.
 */
export default function EditorPreviewPage(props: EditorPreviewPageProps) {
  return (
    <Suspense fallback={null}>
      <PreviewContent {...props} />
    </Suspense>
  );
}
