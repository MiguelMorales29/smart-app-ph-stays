import { propertyPalette, type PropertyPageDraft } from '@smartapp/core';
import { cssVars } from '@smartapp/ui/lib/css-vars';
import { cn } from '@smartapp/ui/lib/utils';

function Place({
  label,
  children,
}: {
  readonly label: string;
  readonly children: React.ReactNode;
}) {
  return (
    <figure className="flex flex-col gap-1.5">
      <div
        aria-hidden="true"
        className="flex h-24 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted"
      >
        {children}
      </div>
      <figcaption className="text-xs text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

/**
 * The logo in the 4 places guests see it (P5 extras, D106): the home-screen icon, the opening
 * screen, the top of the page and a shared link. Drawn small from the draft, so a logo that
 * vanishes on one of them shows up before publishing.
 */
export function LogoPlaces({
  logoSrc,
  look,
  name,
  homeScreenName,
  splashColor,
}: {
  readonly logoSrc: string;
  readonly look: PropertyPageDraft['look'];
  readonly name: string;
  readonly homeScreenName: string;
  readonly splashColor: string;
}) {
  const p = propertyPalette(look);
  const round = look.logoShape === 'circle' ? 'rounded-full' : 'rounded-lg';
  return (
    <section
      aria-labelledby="logo-places-title"
      className="flex flex-col gap-2"
      data-slot="logo-places"
    >
      <h4 id="logo-places-title" className="text-sm font-medium text-foreground">
        Where guests see your logo
      </h4>
      <div
        className="grid grid-cols-2 gap-3"
        style={cssVars({
          '--lp-page': p.property60,
          '--lp-card': p.property30,
          '--lp-text': p.page.foreground,
          '--lp-splash': splashColor,
        })}
      >
        <Place label="Home-screen icon">
          <span className="flex flex-col items-center gap-1">
            <span className="flex size-12 items-center justify-center overflow-hidden rounded-xl bg-(--lp-page) shadow-sm">
              <img src={logoSrc} alt="" className="size-9 object-contain" />
            </span>
            <span className="max-w-20 truncate text-[10px] text-foreground">{homeScreenName}</span>
          </span>
        </Place>
        <Place label="Opening screen">
          <span className="flex h-full w-14 items-center justify-center bg-(--lp-splash)">
            <span className="flex size-8 items-center justify-center rounded-lg bg-(--lp-page)">
              <img src={logoSrc} alt="" className="size-6 object-contain" />
            </span>
          </span>
        </Place>
        <Place label="Top of your page">
          <span className="flex w-full items-center gap-2 bg-(--lp-page) px-3 py-2">
            <img
              src={logoSrc}
              alt=""
              className={cn('size-8 bg-(--lp-card) object-contain', round)}
            />
            <span className="truncate text-xs font-semibold text-(--lp-text)">{name}</span>
          </span>
        </Place>
        <Place label="Shared link">
          <span className="flex aspect-[1200/630] w-[88%] flex-col justify-end gap-1 rounded-md bg-(--lp-page) p-2">
            <img src={logoSrc} alt="" className={cn('size-6 object-contain', round)} />
            <span className="truncate text-[10px] font-semibold text-(--lp-text)">{name}</span>
          </span>
        </Place>
      </div>
    </section>
  );
}
