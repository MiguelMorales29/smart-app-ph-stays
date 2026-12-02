'use client';

import type { CalendarDate } from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { AppSheet } from '@smartapp/ui/compositions/app-sheet';
import { RowControl, RowGroup } from '@smartapp/ui/compositions/grouped-rows';
import { InlineStepper } from '@smartapp/ui/compositions/inline-stepper';
import { StayCalendar, type StayDates } from '@smartapp/ui/compositions/stay-calendar';
import { useFormFactor } from '@smartapp/ui/hooks/use-form-factor';
import { useState } from 'react';

import type { StaySearch } from './stay-search';

export interface DatesSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly value: StaySearch;
  readonly onApply: (next: StaySearch) => void;
  readonly onClear?: (() => void) | undefined;
  readonly today: CalendarDate;
  readonly title?: string | undefined;
  readonly applyLabel?: string | undefined;
  /** Unit page: its taken nights, prices and night limits. The property page leaves them out. */
  readonly takenNights?: readonly CalendarDate[] | undefined;
  readonly nightlyCentavos?: ((night: CalendarDate) => number | null) | undefined;
  readonly minNights?: number | undefined;
  readonly maxNights?: number | undefined;
  readonly lastNight?: CalendarDate | undefined;
  readonly maxGuests?: number | undefined;
}

/**
 * Dates and guests in one sheet (D97): full height on phones with the months scrolling, a wide
 * dialog with two months on desktop. Nothing changes on the page until the guest taps the button.
 */
export function DatesSheet({
  open,
  onOpenChange,
  value,
  onApply,
  onClear,
  today,
  title = 'When are you staying?',
  applyLabel = 'Show units',
  takenNights,
  nightlyCentavos,
  minNights,
  maxNights,
  lastNight,
  maxGuests = 20,
}: DatesSheetProps) {
  const [dates, setDates] = useState<StayDates>({
    checkIn: value.checkIn,
    checkOut: value.checkOut,
  });
  const [adults, setAdults] = useState(value.adults);
  const [children, setChildren] = useState(value.children);
  const wide = useFormFactor() !== 'phone';

  // Each opening starts from what the page shows now (state adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDates({ checkIn: value.checkIn, checkOut: value.checkOut });
      setAdults(value.adults);
      setChildren(value.children);
    }
  }

  const ready = dates.checkIn !== null && dates.checkOut !== null;

  return (
    <AppSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="Pick check-in and check-out, then who's coming."
      height="full"
      size="lg"
      footer={
        <div className="flex w-full items-center gap-2">
          {onClear && (value.checkIn || dates.checkIn) ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-12"
              onClick={() => {
                setDates({ checkIn: null, checkOut: null });
                onClear();
              }}
            >
              Clear dates
            </Button>
          ) : null}
          <Button
            type="button"
            className="min-h-12 flex-1 text-base font-semibold"
            disabled={!ready}
            onClick={() => {
              if (!dates.checkIn || !dates.checkOut) return;
              onApply({ checkIn: dates.checkIn, checkOut: dates.checkOut, adults, children });
            }}
          >
            {applyLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pb-2">
        <StayCalendar
          value={dates}
          onChange={setDates}
          today={today}
          months={wide ? 2 : 1}
          takenNights={takenNights}
          nightlyCentavos={nightlyCentavos}
          minNights={minNights}
          maxNights={maxNights}
          lastNight={lastNight}
        />
        <RowGroup title="Guests">
          <RowControl label="Adults" hint="13 and older">
            <InlineStepper
              label="Adults"
              value={adults}
              onValueChange={setAdults}
              min={1}
              max={Math.max(1, maxGuests - children)}
            />
          </RowControl>
          <RowControl label="Children" hint="2 to 12">
            <InlineStepper
              label="Children"
              value={children}
              onValueChange={setChildren}
              min={0}
              max={Math.max(0, maxGuests - adults)}
            />
          </RowControl>
        </RowGroup>
        {maxGuests < 20 ? (
          <p className="text-sm text-muted-foreground">Up to {maxGuests} guests.</p>
        ) : null}
      </div>
    </AppSheet>
  );
}
