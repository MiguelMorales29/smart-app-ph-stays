'use client';

import { calendarDate, centavos, quoteStay, type CalendarDate } from '@smartapp/core';
import { StayCalendar, type StayDates } from '@smartapp/ui/compositions/stay-calendar';
import { StayPriceSummary } from '@smartapp/ui/compositions/stay-price-summary';
import { useState } from 'react';
import { CalendarCheckoutOnly } from '@smartapp/ui/variants/calendar/calendar-checkout-only';
import { CalendarPriceRange } from '@smartapp/ui/variants/calendar/calendar-price-range';
import { BookingSlotCalendar } from '@smartapp/ui/vendor/opensource-ui/booking-slot-calendar';
import {
  WeekStripCalendar,
  type WeekStripDayState,
} from '@smartapp/ui/vendor/opensource-ui/week-strip-calendar';

const GOLDEN_TODAY = calendarDate('2026-12-10');
const TAKEN_NIGHTS: readonly CalendarDate[] = [
  calendarDate('2026-12-15'),
  calendarDate('2026-12-16'),
];

const WEEK_STATES: Readonly<Record<string, WeekStripDayState>> = {
  '2026-12-10': 'open',
  '2026-12-11': 'open',
  '2026-12-12': 'full',
  '2026-12-13': 'full',
  '2026-12-14': 'closed',
};

function guestNightlyRate(date: CalendarDate): number {
  const day = Number(date.slice(8, 10));
  return day % 7 === 5 || day % 7 === 6 ? 340_000 : 260_000;
}

const KIT_QUOTE = quoteStay({
  terms: {
    base_nightly_centavos: centavos(260_000),
    base_guests: 2,
    min_nights: 1,
    max_nights: 14,
    weekly_discount_percent: 10,
    monthly_discount_percent: 20,
    down_payment_percent: 30,
    down_payment_kind: 'percent',
    down_payment_centavos: null,
    advance_notice_days: 0,
    booking_window_days: 365,
    max_guests: 4,
  },
  weekdayRates: [{ iso_weekday: 5, nightly_centavos: centavos(340_000) }],
  rateOverrides: [],
  fees: [
    {
      code: 'cleaning',
      label: 'Cleaning fee',
      amount_centavos: centavos(50_000),
      basis: 'per_stay',
      is_active: true,
      sort_order: 0,
    },
  ],
  checkIn: calendarDate('2026-12-17'),
  checkOut: calendarDate('2026-12-19'),
  adults: 2,
  children: 0,
  today: GOLDEN_TODAY,
});

/** P5-3 guest pieces: the one stay calendar (K4, K5) and the price summary (D74). */
function StayPiecesSample() {
  const [dates, setDates] = useState<StayDates>({ checkIn: null, checkOut: null });
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          StayCalendar: prices, taken and check-out-only nights, 2+ nights (P5-3)
        </p>
        <StayCalendar
          value={dates}
          onChange={setDates}
          today={GOLDEN_TODAY}
          takenNights={TAKEN_NIGHTS}
          nightlyCentavos={guestNightlyRate}
          minNights={2}
          maxNights={14}
        />
      </div>
      <div className="min-w-0 space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          StayPriceSummary: total first, then what is paid now (D74)
        </p>
        {KIT_QUOTE.ok ? (
          <div className="rounded-2xl border border-border bg-card p-5">
            <StayPriceSummary quote={KIT_QUOTE.data} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Guest-facing UI-4 calendars rendered inside the active PropertyTheme on storefront `/kit`. */
export function StorefrontKitUi4Section({ propertyName }: { readonly propertyName: string }) {
  return (
    <div className="space-y-6">
      <StayPiecesSample />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Stay range with nightly ₱ prices (CalendarPriceRange · Asia/Manila)
          </p>
          <CalendarPriceRange
            todayDate={GOLDEN_TODAY}
            getNightlyCentavos={guestNightlyRate}
            lowRateCentavos={260_000}
            defaultRange={{
              from: calendarDate('2026-12-12'),
              to: calendarDate('2026-12-14'),
            }}
          />
        </div>

        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Check-out-only taken nights (CalendarCheckoutOnly · D75)
          </p>
          <CalendarCheckoutOnly
            todayDate={GOLDEN_TODAY}
            takenNights={TAKEN_NIGHTS}
            minNights={2}
            maxNights={5}
            defaultCheckIn={calendarDate('2026-12-13')}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Quick week availability strip (WeekStripCalendar)
          </p>
          <WeekStripCalendar todayDate={GOLDEN_TODAY} dayStates={WEEK_STATES} />
        </div>

        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Viewing &amp; arrival time slots (BookingSlotCalendar)
          </p>
          <BookingSlotCalendar
            todayDate={GOLDEN_TODAY}
            title={`Book a viewing · ${propertyName}`}
            subtitle="30 min · Manila time"
          />
        </div>
      </div>
    </div>
  );
}
