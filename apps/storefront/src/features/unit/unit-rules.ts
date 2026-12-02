import {
  eachNight,
  nightsBetween,
  weekdayOf,
  type CalendarDate,
  type UnitCalendarView,
} from '@smartapp/core';

/** Every taken night in the calendar window, for StayCalendar (D75 check-out-only is worked out there). */
export function takenNightsFrom(calendar: UnitCalendarView | null): CalendarDate[] {
  if (!calendar) return [];
  const nights = new Set<CalendarDate>();
  for (const range of calendar.taken_ranges) {
    for (const night of eachNight(range.start, range.end)) nights.add(night);
  }
  return [...nights].sort();
}

/** The same nightly price quoteStay uses: a special date, else the weekday price, else the base. */
export function nightlyPriceFor(
  calendar: Pick<UnitCalendarView, 'weekday_rates' | 'rate_overrides'> | null,
  baseCentavos: number,
  night: CalendarDate,
): number {
  if (!calendar) return baseCentavos;
  const override = calendar.rate_overrides.find(
    (item) =>
      nightsBetween(item.during.start, night) >= 0 && nightsBetween(night, item.during.end) > 0,
  );
  if (override) return override.nightly_centavos;
  const weekday = weekdayOf(night);
  const iso = weekday === 0 ? 7 : weekday;
  return (
    calendar.weekday_rates.find((rate) => rate.iso_weekday === iso)?.nightly_centavos ??
    baseCentavos
  );
}

export interface QuoteProblem {
  readonly kind: 'taken' | 'rule';
  readonly message: string;
}

function nights(count: number): string {
  return `${count} ${count === 1 ? 'night' : 'nights'}`;
}

/** Plain words for a refused quote (the P5-3 states). */
export function quoteProblemText(
  code: string,
  reason: unknown,
  terms: {
    readonly min_nights: number;
    readonly max_nights: number;
    readonly advance_notice_days: number;
    readonly max_guests: number;
  },
): QuoteProblem {
  if (code === 'dates_taken') {
    return { kind: 'taken', message: 'Those dates are taken. Pick other dates.' };
  }
  switch (reason) {
    case 'min_nights':
      return { kind: 'rule', message: `Stays here are at least ${nights(terms.min_nights)}.` };
    case 'max_nights':
      return { kind: 'rule', message: `Stays here are at most ${nights(terms.max_nights)}.` };
    case 'too_many_guests':
      return { kind: 'rule', message: `Up to ${terms.max_guests} guests can stay here.` };
    case 'advance_notice':
      return {
        kind: 'rule',
        message: `Book at least ${terms.advance_notice_days} ${terms.advance_notice_days === 1 ? 'day' : 'days'} ahead.`,
      };
    case 'beyond_booking_window':
      return { kind: 'rule', message: 'Those dates are not open for booking yet.' };
    default:
      return { kind: 'rule', message: 'Those dates can’t be booked. Pick other dates.' };
  }
}
