'use client';

import { useSerwist } from '@serwist/turbopack/react';
import { Button } from '@smartapp/ui/components/button';
import { RefreshCwIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * "New version ready · Refresh" (PA-06, plan §6): a bar, not a toast. It waits for the guest's tap and
 * never reloads a page by itself, so nobody loses what they were typing.
 */
export function UpdateBar() {
  const { serwist } = useSerwist();
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (!serwist) return;
    const onWaiting = () => setWaiting(true);
    serwist.addEventListener('waiting', onWaiting);
    return () => serwist.removeEventListener('waiting', onWaiting);
  }, [serwist]);

  if (!waiting) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-popover px-4 py-3 text-popover-foreground shadow-lg"
    >
      <p className="min-w-0 flex-1 text-sm font-medium">New version ready</p>
      <Button
        type="button"
        size="sm"
        className="min-h-11 gap-1.5"
        onClick={() => {
          serwist?.addEventListener('controlling', () => window.location.reload());
          serwist?.messageSkipWaiting();
          window.setTimeout(() => window.location.reload(), 5000);
        }}
      >
        <RefreshCwIcon aria-hidden="true" className="size-4" />
        Refresh
      </Button>
    </div>
  );
}
