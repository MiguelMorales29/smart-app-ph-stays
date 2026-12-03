'use client';

import { Button } from '@smartapp/ui/components/button';
import { Share2Icon } from 'lucide-react';
import { useState } from 'react';

import { LazyShareSheet } from '../property/components/LazySheets';

/** Share a unit (P5-4): the link keeps the guest's dates, so a friend sees the same price. */
export function UnitShareButton({
  unitName,
  propertyName,
}: {
  readonly unitName: string;
  readonly propertyName: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
        aria-label={`Share ${unitName}`}
        className="min-h-11 shrink-0 gap-1.5 rounded-full px-3.5"
      >
        <Share2Icon aria-hidden="true" className="size-4" />
        <span className="text-sm">Share</span>
      </Button>
      {mounted ? (
        <LazyShareSheet
          open={open}
          onOpenChange={setOpen}
          url={window.location.href.split('#')[0] ?? ''}
          title={`Share ${unitName}`}
          shareTitle={`${unitName} · ${propertyName}`}
          qrFileName={`${unitName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr`}
        />
      ) : null}
    </>
  );
}
