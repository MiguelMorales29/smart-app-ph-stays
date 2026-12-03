import { Link } from '@tanstack/react-router';
import { ExternalLinkIcon, PrinterIcon, RocketIcon, Share2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@smartapp/ui/components/button';
import { ShareSheet } from '@smartapp/ui/compositions/share-sheet';
import { useOwnerPropertyQuery } from '@/data/property/reads';
import { publicPageUrl, shortPageUrl } from '@/app/public-url';

/**
 * Home "Your page" card (O2, OW-20): whether the page is live, its address, View live, and the share
 * kit (link, QR, printable poster), and Edit, which opens Your Smart App (P5-5).
 */
export function YourPageCard() {
  const property = useOwnerPropertyQuery();
  const [shareOpen, setShareOpen] = useState(false);
  if (!property.data) return null;
  const { property: place, page } = property.data;
  const live = page?.published != null;
  const url = publicPageUrl(place.slug);

  return (
    <section
      aria-labelledby="your-page-title"
      data-slot="your-page-card"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <h2 id="your-page-title" className="font-heading text-base font-semibold">
          Your page
        </h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span
            aria-hidden="true"
            className={
              live ? 'size-2 rounded-full bg-success' : 'size-2 rounded-full bg-muted-foreground'
            }
          />
          <span>{live ? 'Live' : 'Not live yet'}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate tabular">{shortPageUrl(place.slug)}</span>
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="min-h-11 gap-1.5 sm:min-h-9"
          nativeButton={false}
          render={<Link to="/editor" />}
        >
          <RocketIcon aria-hidden="true" className="size-4" />
          Edit
        </Button>
        {live ? (
          <Button
            variant="outline"
            className="min-h-11 gap-1.5 sm:min-h-9"
            nativeButton={false}
            render={<a href={url} target="_blank" rel="noopener noreferrer" />}
          >
            View live
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
        <Button className="min-h-11 gap-1.5 sm:min-h-9" onClick={() => setShareOpen(true)}>
          <Share2Icon aria-hidden="true" className="size-4" />
          Share your page
        </Button>
      </div>
      <ShareSheet
        open={shareOpen}
        onOpenChange={setShareOpen}
        url={url}
        title="Share your page"
        shareTitle={place.name}
        qrFileName={`${place.slug}-qr`}
      >
        <Button
          variant="outline"
          className="min-h-12 w-full gap-2"
          nativeButton={false}
          render={<Link to="/share/poster" />}
        >
          <PrinterIcon aria-hidden="true" className="size-4" />
          Print a QR poster
        </Button>
      </ShareSheet>
    </section>
  );
}
