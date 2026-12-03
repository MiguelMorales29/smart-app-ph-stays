import { CheckIcon, WandSparklesIcon } from 'lucide-react';
import {
  contrastRatio,
  hexToOklch,
  parseOklch,
  propertyPalette,
  type PropertyPageDraft,
} from '@smartapp/core';
import { cssVars } from '@smartapp/ui/lib/css-vars';

function ratioText(ratio: number): string {
  return `${ratio.toFixed(1)}:1`;
}

/**
 * The 60 · 30 · 10 guests will see and the five readability checks (ported from the food app,
 * "Readability is fixed for the owner, not blocked"): a check that needed a change says what moved.
 */
export function PaletteCheck({ look }: { readonly look: PropertyPageDraft['look'] }) {
  const p = propertyPalette(look);
  const asked = hexToOklch(look.brandColor);
  const drawn = parseOklch(p.property10) ?? hexToOklch(p.property10);
  const buttonsMoved = asked && drawn ? Math.abs(asked.l - drawn.l) > 0.01 : false;
  const checks = [
    { label: 'Words on the page', ratio: contrastRatio(p.property60, p.page.foreground), min: 4.5 },
    { label: 'Words on cards', ratio: contrastRatio(p.property30, p.foreground), min: 4.5 },
    {
      label: 'Words on buttons',
      ratio: contrastRatio(p.property10, p.property10Foreground),
      min: 4.5,
    },
    {
      label: 'Buttons stand out',
      ratio: Math.min(
        contrastRatio(p.property10, p.property60),
        contrastRatio(p.property10, p.property30),
      ),
      min: 3,
    },
    { label: 'Links on the page', ratio: contrastRatio(p.page.link, p.property60), min: 4.5 },
  ];
  return (
    <section
      aria-labelledby="palette-check-title"
      className="flex flex-col gap-2"
      data-slot="palette-check"
    >
      <h3 id="palette-check-title" className="text-sm font-medium text-muted-foreground">
        What guests see
      </h3>
      <div className="flex h-10 overflow-hidden rounded-xl border border-border" aria-hidden="true">
        <span className="w-[60%] bg-(--c60)" style={cssVars({ '--c60': p.property60 })} />
        <span className="w-[30%] bg-(--c30)" style={cssVars({ '--c30': p.property30 })} />
        <span className="w-[10%] bg-(--c10)" style={cssVars({ '--c10': p.property10 })} />
      </div>
      <p className="text-xs text-muted-foreground">Page 60 · cards 30 · buttons 10</p>
      <ul className="flex flex-col gap-1">
        {checks.map((check) => (
          <li key={check.label} className="flex items-center gap-2 text-sm text-foreground">
            <CheckIcon aria-hidden="true" className="size-4 text-success" />
            <span className="flex-1">{check.label}</span>
            <span className="text-muted-foreground tabular">{ratioText(check.ratio)}</span>
          </li>
        ))}
      </ul>
      {buttonsMoved ? (
        <p className="flex items-start gap-2 rounded-xl bg-info-tint p-2 text-sm text-foreground">
          <WandSparklesIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-info" />
          We made your button colour a little{' '}
          {drawn && asked && drawn.l < asked.l ? 'deeper' : 'lighter'} so the words on it stay easy
          to read.
        </p>
      ) : null}
    </section>
  );
}
