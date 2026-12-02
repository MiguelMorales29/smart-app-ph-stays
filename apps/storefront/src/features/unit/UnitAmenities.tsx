'use client';

import type { PublicAmenityView } from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { AmenityGlyph } from '@smartapp/ui/compositions/amenity-glyph';
import { AppSheet } from '@smartapp/ui/compositions/app-sheet';
import { useState } from 'react';

const SHOWN = 10;

function AmenityGrid({ amenities }: { readonly amenities: readonly PublicAmenityView[] }) {
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {amenities.map((amenity) => (
        <li key={amenity.id} className="flex items-center gap-3 text-sm">
          <AmenityGlyph
            icon={amenity.icon}
            className="size-5 shrink-0 text-[var(--card-link,var(--property-10-text))]"
          />
          <span>{amenity.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** What this place offers: the first 10, the rest in a sheet (P5-3). */
export function UnitAmenities({ amenities }: { readonly amenities: readonly PublicAmenityView[] }) {
  const [open, setOpen] = useState(false);
  if (amenities.length === 0) return null;
  return (
    <section aria-labelledby="unit-amenities" className="space-y-4">
      <h2 id="unit-amenities" className="font-heading text-xl font-semibold tracking-tight">
        What this place offers
      </h2>
      <AmenityGrid amenities={amenities.slice(0, SHOWN)} />
      {amenities.length > SHOWN ? (
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(true)}
            className="min-h-11"
          >
            Show all {amenities.length} amenities
          </Button>
          <AppSheet open={open} onOpenChange={setOpen} title="What this place offers" size="md">
            <AmenityGrid amenities={amenities} />
          </AppSheet>
        </>
      ) : null}
    </section>
  );
}
