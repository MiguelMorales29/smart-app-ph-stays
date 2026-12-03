'use client';

import { Banner, BannerIcon, BannerTitle } from '@smartapp/ui/components/banner';
import { WifiOff } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener('offline', callback);
  window.addEventListener('online', callback);
  return () => {
    window.removeEventListener('offline', callback);
    window.removeEventListener('online', callback);
  };
}

function getOfflineSnapshot(): boolean {
  return !window.navigator.onLine;
}

function getOfflineServerSnapshot(): boolean {
  return false;
}

export function OfflineBanner() {
  const offline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOfflineSnapshot,
    getOfflineServerSnapshot,
  );

  // PA-06: while offline the saved copy hides dates, prices and Reserve (`data-online-only`).
  useEffect(() => {
    if (offline) document.documentElement.dataset.offline = '';
    else delete document.documentElement.dataset.offline;
  }, [offline]);

  if (!offline) {
    return null;
  }

  return (
    <Banner
      variant="warning"
      dismissible={false}
      className="rounded-none border-x-0 border-t-0 px-4 py-2"
      aria-label="Offline notice"
    >
      <BannerIcon>
        <WifiOff className="size-4" />
      </BannerIcon>
      <BannerTitle>You're offline. Prices and dates show again when you're back.</BannerTitle>
    </Banner>
  );
}
