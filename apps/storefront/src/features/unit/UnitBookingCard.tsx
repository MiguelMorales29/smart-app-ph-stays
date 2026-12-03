'use client';

import {
  formatPeso,
  type CalendarDate,
  type PropertyContact,
  type StayQuote,
  type UnitCalendarView,
  type WeeklyHours,
} from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { AppSheet } from '@smartapp/ui/compositions/app-sheet';
import { StayPriceSummary, payNowText } from '@smartapp/ui/compositions/stay-price-summary';
import { cn } from '@smartapp/ui/lib/utils';
import { CalendarIcon, CircleAlertIcon, MessageSquareIcon } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { LazyPropertyContactSheet } from '../property/components/LazySheets';
import { formatManilaStayRangeShort } from '../property/stay-words';
import { LazyDatesSheet } from '@/features/property/components/LazySheets';
import { guestsText, withStay } from '../stay/stay-search';
import { useStaySearch } from '../stay/use-stay-search';
import { nightlyPriceFor, takenNightsFrom, type QuoteProblem } from './unit-rules';

export interface UnitBookingCardProps {
  readonly slug: string;
  readonly unitSlug: string;
  readonly unitName: string;
  readonly propertyName: string;
  readonly fromText: string | null;
  readonly feeNote: string | null;
  readonly baseNightlyCentavos: number;
  readonly calendar: UnitCalendarView | null;
  readonly today: CalendarDate;
  readonly minNights: number;
  readonly maxNights: number;
  readonly maxGuests: number;
  readonly quote: StayQuote | null;
  readonly problem: QuoteProblem | null;
  readonly contact: PropertyContact;
  readonly replyHours: WeeklyHours | null;
  /** `card`: the sticky desktop card and the phone section; `bar`: the phone Reserve bar. */
  readonly variant?: 'card' | 'bar' | undefined;
  readonly bookable: boolean;
}

/**
 * Dates, guests, price and Reserve for one unit (P5-3, D74, D75, D97). The dates live in the address;
 * the server prices them with quoteStay, so the card shows exactly what the booking will charge.
 */
export function UnitBookingCard(props: UnitBookingCardProps) {
  const { search, setSearch, pending } = useStaySearch();
  const [datesOpen, setDatesOpen] = useState(false);
  // The sheet's code loads the first time it opens and then stays, so closing still animates.
  const [datesMounted, setDatesMounted] = useState(false);
  if (datesOpen && !datesMounted) setDatesMounted(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMounted, setContactMounted] = useState(false);
  const taken = useMemo(() => takenNightsFrom(props.calendar), [props.calendar]);
  const hasDates = search.checkIn !== null && search.checkOut !== null;
  const lastNight = props.calendar?.window_end;

  const question =
    hasDates && search.checkIn && search.checkOut
      ? `Hi! Is ${props.unitName} free on ${formatManilaStayRangeShort(search.checkIn, search.checkOut)} for ${guestsText(search)}?`
      : `Hi! I'd like to ask about ${props.unitName}.`;

  const reserveHref = withStay(`/${props.slug}/book`, search, { unit: props.unitSlug });
  const canReserve = props.bookable && hasDates && props.quote !== null && !pending;

  const openDates = () => setDatesOpen(true);
  const ask = () => {
    setContactMounted(true);
    setContactOpen(true);
  };

  const reserveButton = (
    <Button
      nativeButton={!canReserve}
      disabled={!canReserve && hasDates}
      render={canReserve ? <Link href={reserveHref} /> : undefined}
      onClick={canReserve ? undefined : openDates}
      className="min-h-12 flex-1 text-base font-semibold"
    >
      {hasDates ? 'Reserve' : 'Add dates'}
    </Button>
  );

  const sheets = (
    <>
      {datesMounted ? (
        <LazyDatesSheet
          open={datesOpen}
          onOpenChange={setDatesOpen}
          value={search}
          today={props.today}
          title="Pick your dates"
          applyLabel="Show the price"
          takenNights={taken}
          nightlyCentavos={(night) =>
            nightlyPriceFor(props.calendar, props.baseNightlyCentavos, night)
          }
          minNights={props.minNights}
          maxNights={props.maxNights}
          lastNight={lastNight}
          maxGuests={props.maxGuests}
          onApply={(next) => {
            setDatesOpen(false);
            setSearch(next);
          }}
          onClear={() => {
            setDatesOpen(false);
            setSearch(null);
          }}
        />
      ) : null}
      {props.quote ? (
        <AppSheet
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
          title="Price details"
          description={`${props.unitName} · ${
            search.checkIn && search.checkOut
              ? formatManilaStayRangeShort(search.checkIn, search.checkOut)
              : ''
          }`}
          size="sm"
        >
          <StayPriceSummary quote={props.quote} />
        </AppSheet>
      ) : null}
      {contactMounted ? (
        <LazyPropertyContactSheet
          open={contactOpen}
          onOpenChange={setContactOpen}
          propertyName={props.propertyName}
          contact={props.contact}
          replyHours={props.replyHours}
          message={question}
          title={`Ask ${props.propertyName}`}
        />
      ) : null}
    </>
  );

  if (props.variant === 'bar') {
    return (
      <>
        <div className="flex items-center gap-3" data-slot="unit-reserve-bar">
          <button
            type="button"
            onClick={props.quote ? () => setDetailsOpen(true) : openDates}
            className="min-w-0 flex-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {props.quote ? (
              <>
                <span className="block font-heading text-lg leading-tight font-semibold tabular">
                  {formatPeso(props.quote.total_centavos)}
                </span>
                <span className="block truncate text-xs text-muted-foreground underline underline-offset-2">
                  {search.checkIn && search.checkOut
                    ? `${formatManilaStayRangeShort(search.checkIn, search.checkOut)} · total`
                    : 'Total'}
                </span>
              </>
            ) : (
              <>
                <span className="block font-heading text-base leading-tight font-semibold tabular">
                  {props.fromText ?? 'Add dates'}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {props.problem?.message ?? props.feeNote ?? 'Add dates for the total'}
                </span>
              </>
            )}
          </button>
          <Button
            type="button"
            variant="outline"
            onClick={ask}
            aria-label="Ask a question"
            className="min-h-12 shrink-0 px-3"
          >
            <MessageSquareIcon aria-hidden="true" className="size-5" />
          </Button>
          <div className="flex w-32 shrink-0">{reserveButton}</div>
        </div>
        {sheets}
      </>
    );
  }

  return (
    <div
      data-slot="unit-booking-card"
      className={cn(
        'space-y-4 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm',
        pending && 'opacity-70',
      )}
    >
      {props.quote ? (
        <div>
          <p className="font-heading text-2xl font-semibold tabular">
            {formatPeso(props.quote.total_centavos)}
            <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
              total
            </span>
          </p>
          <p className="text-sm text-muted-foreground">{payNowText(props.quote)}</p>
        </div>
      ) : (
        <div>
          <p className="font-heading text-xl font-semibold tabular">{props.fromText}</p>
          {props.feeNote ? <p className="text-sm text-muted-foreground">{props.feeNote}</p> : null}
        </div>
      )}

      <button
        type="button"
        onClick={openDates}
        className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-background px-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <CalendarIcon
          aria-hidden="true"
          className="size-5 shrink-0 text-[var(--card-link,var(--primary))]"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            {search.checkIn && search.checkOut
              ? formatManilaStayRangeShort(search.checkIn, search.checkOut)
              : 'Add dates'}
          </span>
          <span className="block text-xs text-muted-foreground">{guestsText(search)}</span>
        </span>
        <span className="text-sm text-[var(--card-link,var(--primary))]">
          {hasDates ? 'Change' : 'Pick'}
        </span>
      </button>

      {props.problem ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-muted px-3.5 py-3 text-sm text-foreground"
        >
          <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          {props.problem.message}
        </p>
      ) : null}

      {props.quote ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="text-sm font-medium text-[var(--card-link,var(--primary))] underline underline-offset-4"
          >
            See price details
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        {props.bookable ? reserveButton : null}
        <Button type="button" variant="outline" onClick={ask} className="min-h-12 gap-2">
          <MessageSquareIcon aria-hidden="true" className="size-4" />
          Ask a question
        </Button>
      </div>
      {!props.bookable ? (
        <p className="text-sm text-muted-foreground">
          Online booking is paused. Ask the host instead.
        </p>
      ) : null}
      {sheets}
    </div>
  );
}
