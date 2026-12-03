'use client';

import { Button } from '@smartapp/ui/components/button';
import {
  QRCode,
  QRCodeCanvas,
  QRCodeDownload,
  QRCodeSkeleton,
} from '@smartapp/ui/components/qr-code';
import { AppSheet } from '@smartapp/ui/compositions/app-sheet';
import { CopyButton } from '@smartapp/ui/compositions/copy-button';
import { DownloadIcon, Share2Icon } from 'lucide-react';
import { useSyncExternalStore, type ReactNode } from 'react';

export interface ShareSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** The full link to share. */
  readonly url: string;
  /** Sheet title, e.g. "Share Ulap Suites". */
  readonly title: string;
  /** What the phone's share sheet sends with the link. */
  readonly shareTitle: string;
  readonly shareText?: string | undefined;
  /** File name for the QR picture, without ".png". */
  readonly qrFileName: string;
  /** Extra actions under the QR (the owner's printable poster). */
  readonly children?: ReactNode;
}

const noop = () => () => undefined;

/**
 * Share a page (P5-4, A22, OW-20): copy the link, show or save its QR, or open the phone's own share
 * sheet. Guests and owners use the same sheet; owners add the poster below.
 */
export function ShareSheet({
  open,
  onOpenChange,
  url,
  title,
  shareTitle,
  shareText,
  qrFileName,
  children,
}: ShareSheetProps) {
  const canShare = useSyncExternalStore(
    noop,
    () => typeof navigator.share === 'function',
    () => false,
  );
  const shortUrl = url.replace(/^https?:\/\//, '');

  return (
    <AppSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="Send the link, or let them scan the code with their phone camera."
      size="sm"
    >
      <div className="space-y-5 pb-2" data-slot="share-sheet">
        <QRCode value={url} size={220} className="flex flex-col items-center gap-3">
          <div className="rounded-2xl border border-border bg-card p-3">
            <QRCodeCanvas />
            <QRCodeSkeleton />
          </div>
          <QRCodeDownload
            filename={qrFileName}
            render={<Button type="button" variant="outline" className="min-h-11 gap-2" />}
          >
            <DownloadIcon aria-hidden="true" className="size-4" />
            Save QR picture
          </QRCodeDownload>
        </QRCode>

        <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 py-1.5 pr-1.5 pl-3.5">
          <span className="min-w-0 flex-1 truncate text-sm tabular">{shortUrl}</span>
          <CopyButton value={url} label="Copy link" copiedLabel="Link copied" />
        </div>

        {canShare ? (
          <Button
            type="button"
            className="min-h-12 w-full gap-2 text-base font-semibold"
            onClick={() => {
              navigator
                .share({ title: shareTitle, ...(shareText ? { text: shareText } : {}), url })
                .catch(() => undefined);
            }}
          >
            <Share2Icon aria-hidden="true" className="size-4" />
            More ways to share
          </Button>
        ) : null}
        {children}
      </div>
    </AppSheet>
  );
}
