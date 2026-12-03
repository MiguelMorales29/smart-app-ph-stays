import { PrinterIcon } from 'lucide-react';
import { Button } from '@smartapp/ui/components/button';
import { QRCode, QRCodeCanvas, QRCodeSkeleton } from '@smartapp/ui/components/qr-code';
import { ErrorState } from '@smartapp/ui/compositions/error-state';
import { LoadingState } from '@smartapp/ui/compositions/loading-state';
import { useOwnerPropertyQuery } from '@/data/property/reads';
import { publicPageUrl, shortPageUrl } from '@/app/public-url';

/**
 * The printable QR poster (OW-20): A5, the property's name, a big QR and "Scan to book direct". Print
 * it, or choose "Save as PDF" in the print window. Only the poster prints.
 */
export function QrPosterPage() {
  const property = useOwnerPropertyQuery();
  if (property.isPending) return <LoadingState label="Loading your poster" />;
  if (!property.data) {
    return (
      <ErrorState
        title="We couldn't load your poster"
        message="Check your connection and try again."
        onRetry={() => void property.refetch()}
      />
    );
  }
  const { property: place } = property.data;

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-6">
      <div className="w-full space-y-1 print:hidden">
        <h1 className="font-heading text-xl font-semibold">QR poster</h1>
        <p className="text-sm text-muted-foreground">
          Put it at the front desk, in each unit or on your posts. Guests scan it with their phone
          camera to open your page.
        </p>
      </div>
      <article
        data-slot="qr-poster"
        className="qr-poster flex aspect-[148/210] w-full flex-col items-center justify-between rounded-2xl border border-border bg-card p-8 text-center text-card-foreground shadow-sm"
      >
        <div className="space-y-1">
          <p className="font-heading text-3xl font-semibold tracking-tight">{place.name}</p>
          {place.tagline ? <p className="text-muted-foreground">{place.tagline}</p> : null}
        </div>
        <QRCode value={publicPageUrl(place.slug)} size={240} className="flex flex-col items-center">
          <QRCodeCanvas />
          <QRCodeSkeleton />
        </QRCode>
        <div className="space-y-1">
          <p className="font-heading text-2xl font-semibold">Scan to book direct</p>
          <p className="text-sm text-muted-foreground tabular">{shortPageUrl(place.slug)}</p>
        </div>
      </article>
      <Button className="min-h-12 w-full gap-2 print:hidden" onClick={() => window.print()}>
        <PrinterIcon aria-hidden="true" className="size-4" />
        Print or save as PDF
      </Button>
    </div>
  );
}
