import type { ReactElement } from 'react';

import type { AppLook } from './app-images';

export interface ShareCardText {
  readonly title: string;
  readonly line: string | null;
  readonly price: string | null;
  readonly footer: string;
}

/**
 * The share picture (PA-08): 1200 × 630, the property's colours, logo, name, area and price. Photos are
 * WebP, which the image renderer can't draw, so the card is typographic until uploads keep a PNG copy.
 */
export function shareCard(look: AppLook, logo: string | null, text: ShareCardText): ReactElement {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 72,
        backgroundColor: look.page,
        color: '#111111', // brand-guard-ignore: drawn picture, the palette keeps page text dark
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} width={96} height={96} alt="" />
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 96,
              height: 96,
              borderRadius: 24,
              backgroundColor: look.brand,
              color: look.brandText,
              fontSize: 40,
              fontWeight: 700,
            }}
          >
            {look.initials}
          </div>
        )}
        <div style={{ display: 'flex', fontSize: 34, opacity: 0.75 }}>{look.name}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>
          {text.title}
        </div>
        {text.line ? (
          <div style={{ display: 'flex', fontSize: 34, opacity: 0.8 }}>{text.line}</div>
        ) : null}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {text.price ? (
          <div
            style={{
              display: 'flex',
              padding: '14px 28px',
              borderRadius: 999,
              backgroundColor: look.brand,
              color: look.brandText,
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            {text.price}
          </div>
        ) : (
          <div style={{ display: 'flex' }} />
        )}
        <div style={{ display: 'flex', fontSize: 26, opacity: 0.6 }}>{text.footer}</div>
      </div>
    </div>
  );
}
