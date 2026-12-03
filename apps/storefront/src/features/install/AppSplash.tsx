'use client';

import { useEffect, useState } from 'react';

const SEEN_KEY = 'smartapp.splash.seen';
const MAX_MS = 1200;

export interface AppSplashProps {
  readonly colour: string;
  readonly textColour: string;
  readonly tileColour: string;
  readonly logoSrc: string | null;
  readonly initials: string;
  readonly name: string | null;
  readonly tagline: string | null;
  readonly brand: string;
  readonly brandText: string;
}

/**
 * Our splash (layer 2, §7a rules 3 to 6): only in the installed app, only on a cold start, in the
 * splash colour the phone's own launch screen used, gone as soon as the page is ready and never after
 * 1.2 s. It fades; with reduced motion it simply disappears.
 */
/** True when this app session already showed the splash (a page change, not a cold start). */
function readSeen(): boolean {
  try {
    const seen = sessionStorage.getItem(SEEN_KEY) === '1';
    sessionStorage.setItem(SEEN_KEY, '1');
    return seen;
  } catch {
    return false;
  }
}

export function AppSplash(props: AppSplashProps) {
  const [state, setState] = useState<'off' | 'on' | 'leaving'>('off');

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator && navigator.standalone === true);
    const seen = readSeen();
    if (!standalone || seen) return;
    const show = window.setTimeout(() => setState('on'), 0);
    const leave = () => setState((current) => (current === 'on' ? 'leaving' : current));
    const timer = window.setTimeout(leave, MAX_MS);
    if (document.readyState === 'complete') window.setTimeout(leave, 300);
    else window.addEventListener('load', leave, { once: true });
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(timer);
      window.removeEventListener('load', leave);
    };
  }, []);

  if (state === 'off') return null;
  return (
    <div
      aria-hidden="true"
      data-slot="app-splash"
      onTransitionEnd={() => setState('off')}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 transition-opacity duration-slow motion-reduce:transition-none data-[state=leaving]:pointer-events-none data-[state=leaving]:opacity-0"
      data-state={state}
      // brand-guard-ignore: the splash must match the manifest's plain colour exactly
      style={{ backgroundColor: props.colour, color: props.textColour }}
    >
      {props.logoSrc ? (
        <span
          className="flex size-28 items-center justify-center rounded-3xl"
          // brand-guard-ignore: the same page-coloured tile as the phone's launch picture
          style={{ backgroundColor: props.tileColour }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={props.logoSrc} alt="" className="size-20 object-contain" />
        </span>
      ) : (
        <span
          className="flex size-28 items-center justify-center rounded-3xl text-4xl font-bold"
          // brand-guard-ignore: plain colours from the property palette
          style={{ backgroundColor: props.brand, color: props.brandText }}
        >
          {props.initials}
        </span>
      )}
      {props.name ? <p className="font-heading text-lg font-semibold">{props.name}</p> : null}
      {props.tagline ? <p className="text-sm opacity-80">{props.tagline}</p> : null}
    </div>
  );
}
