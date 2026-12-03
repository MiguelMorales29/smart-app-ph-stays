import { useEffect, useState } from 'react';
import { readLogo, type LogoReading } from '@smartapp/core/style-designer';

// The logo is read small: enough for its colours, quick on an old phone.
const SAMPLE_SIDE = 96;

export type LogoRead =
  | { readonly status: 'none' }
  | { readonly status: 'reading' }
  | { readonly status: 'failed' }
  | { readonly status: 'ready'; readonly reading: LogoReading };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // Demo and stored logos come from another address; they allow reading their pixels (CORS).
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('logo_unreadable'));
    image.src = src;
  });
}

/** The logo's colours, edge and white box, worked out on this device (ported from the food app). */
export function useLogoColours(src: string | null): LogoRead {
  const [result, setResult] = useState<{ readonly src: string; readonly read: LogoRead } | null>(
    null,
  );
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    loadImage(src)
      .then((image) => {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE_SIDE;
        canvas.height = SAMPLE_SIDE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('logo_unreadable');
        context.drawImage(image, 0, 0, SAMPLE_SIDE, SAMPLE_SIDE);
        const pixels = context.getImageData(0, 0, SAMPLE_SIDE, SAMPLE_SIDE).data;
        const reading = readLogo(pixels, SAMPLE_SIDE, SAMPLE_SIDE);
        if (!cancelled) setResult({ src, read: { status: 'ready', reading } });
      })
      .catch(() => {
        if (!cancelled) setResult({ src, read: { status: 'failed' } });
      });
    return () => {
      cancelled = true;
    };
  }, [src]);
  if (!src) return { status: 'none' };
  return result?.src === src ? result.read : { status: 'reading' };
}
