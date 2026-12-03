import { EmptyState } from '@smartapp/ui/compositions/empty-state';
import { WifiOffIcon } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "You're offline · Smart App PH",
  robots: { index: false, follow: false },
};

// Precached by the service worker (PA-06): a page never opened before shows this without signal.
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md items-center px-6">
      <EmptyState
        icon={<WifiOffIcon aria-hidden="true" />}
        title="You're offline"
        description="This page hasn't been saved on this phone yet. Connect to the internet and try again. Pages you opened before still work offline."
      />
    </main>
  );
}
