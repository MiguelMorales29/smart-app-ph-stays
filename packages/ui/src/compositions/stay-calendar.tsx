'use client';

// One stay calendar for guest pages (P5-3, K4): nightly prices (from CalendarPriceRange), check-out-only
// taken nights (D75, from CalendarCheckoutOnly), two months on wide screens (CalendarTwoMonths) and the
// unit's minimum and maximum nights, in the property's own colours (K5). Dates are Asia/Manila.
import { useMemo, useState } from 'react';
import type { DateRange } from 'react-day-picker';

import { MANILA_TIME_ZONE, addDays, type CalendarDate } from '@smartapp/core';
import { Calendar, CalendarDayButton } from '@smartapp/ui/components/calendar';
import { cn } from 'cn';

import {
  evaluateCheckoutOnlyCandidate,
  formatManilaCalendarDate,
  manilaCalendarDateToDate,
  toManilaCalendarDate,
} from '../lib/manila-calendar';
import { formatShortCalendarPrice } from '../variants/calendar/calendar-price-range';

export interface StayDates {
  readonly checkIn: CalendarDate | null;
  readonly checkOut: CalendarDate | null;
}

export interface StayCalendarProps {
  readonly value: StayDates;
  readonly onChange: (next: StayDates) => void;
  /** Nights already taken (booked, held or blocked), as Manila dates. */
  readonly takenNights?: readonly CalendarDate[] | undefined;
  /** The nightly price in centavos for a night, or null to hide it. */
  readonly nightlyCentavos?: ((night: CalendarDate) => number | null) | undefined;
  readonly today: CalendarDate;
  readonly minNights?: number | undefined;
  readonly maxNights?: number | undefined;
  /** The last night a guest can book (booking window). */
  readonly lastNight?: CalendarDate | undefined;
  /** 1 on phones (months scroll in the sheet), 2 side by side on desktop. */
  readonly months?: 1 | 2 | undefined;
  readonly className?: string | undefined;
}

function nightsWord(count: number): string {
  return `${count} ${count === 1 ? 'night' : 'nights'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "17 Dec", the way our screens write dates (smartapp-ui-writing). */
function shortDate(iso: CalendarDate): string {
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''}`;
}

export function StayCalendar({
  value,
  onChange,
  takenNights = [],
  nightlyCentavos,
  today,
  minNights = 1,
  maxNights,
  lastNight,
  months = 1,
  className,
}: StayCalendarProps) {
  const takenSet = useMemo(() => new Set<string>(takenNights), [takenNights]);
  const [note, setNote] = useState<string | null>(null);
  const { checkIn, checkOut } = value;
  const picking = checkIn !== null && checkOut === null ? checkIn : null;

  const selected: DateRange | undefined = checkIn
    ? {
        from: manilaCalendarDateToDate(checkIn),
        ...(checkOut ? { to: manilaCalendarDateToDate(checkOut) } : {}),
      }
    : undefined;

  const evaluate = (iso: CalendarDate, from: CalendarDate | null) =>
    evaluateCheckoutOnlyCandidate({
      candidate: iso,
      today,
      takenNights: takenSet,
      checkIn: from,
      minNights,
      maxNights,
    });

  const isCheckoutOnly = (iso: CalendarDate): boolean => {
    if (!picking || iso <= picking || !takenSet.has(iso)) return false;
    return evaluate(iso, picking).allowed;
  };

  const isDisabled = (date: Date): boolean => {
    const iso = toManilaCalendarDate(date);
    if (iso < today) return true;
    if (lastNight && iso > addDays(lastNight, picking ? 1 : 0)) return true;
    if (picking && iso > picking) {
      const verdict = evaluate(iso, picking);
      // A stay that is too short stays tappable so the guest hears why; a stretch over a taken
      // night or past the longest stay is closed.
      return !verdict.allowed && verdict.nights >= minNights;
    }
    // Taken nights stay tappable (struck through, read as "taken") so a tap can explain them.
    return false;
  };

  const onDayClick = (day: Date) => {
    const iso = toManilaCalendarDate(day);
    if (!picking || iso <= picking) {
      if (takenSet.has(iso)) {
        setNote(
          picking === null && checkIn === null
            ? 'That night is taken. Pick another check-in date.'
            : 'That night is taken. You can check out that morning, but not check in.',
        );
        return;
      }
      if (iso < today) return;
      setNote(checkOut ? 'New check-in picked. Now pick your check-out date.' : null);
      onChange({ checkIn: iso, checkOut: null });
      return;
    }
    const verdict = evaluate(iso, picking);
    if (!verdict.allowed) {
      if (verdict.nights < minNights) {
        setNote(`Stays here are at least ${nightsWord(minNights)}.`);
      } else if (maxNights !== undefined && verdict.nights > maxNights) {
        setNote(`Stays here are at most ${nightsWord(maxNights)}.`);
      } else {
        setNote('Those dates include a night that is taken. Pick other dates.');
      }
      return;
    }
    setNote(
      verdict.isCheckoutOnly
        ? `Check-out only on ${shortDate(iso)}: the next guest arrives that afternoon.`
        : null,
    );
    onChange({ checkIn: picking, checkOut: iso });
  };

  const defaultMonth = manilaCalendarDateToDate(checkIn ?? today);

  return (
    <div data-slot="stay-calendar" className={cn('w-full space-y-2', className)}>
      <Calendar
        mode="range"
        timeZone={MANILA_TIME_ZONE}
        selected={selected}
        onDayClick={onDayClick}
        defaultMonth={defaultMonth}
        today={manilaCalendarDateToDate(today)}
        numberOfMonths={months}
        disabled={isDisabled}
        showOutsideDays={false}
        modifiers={{
          checkoutOnly: (date) => isCheckoutOnly(toManilaCalendarDate(date)),
          taken: (date) => {
            const iso = toManilaCalendarDate(date);
            return takenSet.has(iso) && !isCheckoutOnly(iso);
          },
        }}
        className="w-full rounded-xl bg-transparent p-0 [--cell-size:--spacing(11)]"
        classNames={{
          root: 'w-full',
          months: cn('relative flex w-full flex-col gap-6', months === 2 && 'md:flex-row'),
          month: 'flex w-full flex-col gap-3',
          month_grid: 'w-full table-fixed border-collapse',
          week: 'mt-1 flex w-full gap-0.5',
        }}
        components={{
          DayButton: ({ children, modifiers, day, className: dayClassName, ...props }) => {
            const iso = toManilaCalendarDate(day.date);
            const outOnly = Boolean(modifiers['checkoutOnly']);
            const taken = Boolean(modifiers['taken']);
            const endpoint = Boolean(modifiers.range_start || modifiers.range_end);
            const price =
              nightlyCentavos && !modifiers.disabled && !taken && !outOnly
                ? nightlyCentavos(iso)
                : null;
            return (
              <CalendarDayButton
                day={day}
                modifiers={modifiers}
                {...props}
                aria-label={undefined}
                className={cn(
                  'min-w-0 gap-0.5 px-0.5 [&>span]:opacity-100',
                  outOnly && !endpoint && 'border border-dashed border-primary/60 bg-primary-tint',
                  taken && !endpoint && 'text-muted-foreground line-through',
                  dayClassName,
                )}
              >
                <span className="sr-only">
                  {formatManilaCalendarDate(iso, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  {taken ? ', taken' : ''}
                  {outOnly ? ', check-out only' : ''}
                  {price !== null ? `, ₱${Math.round(price / 100).toLocaleString('en-PH')}` : ''}
                </span>
                <span aria-hidden="true" className="text-sm leading-none font-medium tabular-nums">
                  {children}
                </span>
                {outOnly ? (
                  <span aria-hidden="true" className="text-[9px] leading-none font-medium">
                    Out
                  </span>
                ) : price !== null ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'max-w-full truncate text-[9px] leading-none tabular-nums sm:text-[10px]',
                      endpoint ? 'text-primary-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {formatShortCalendarPrice(price)}
                  </span>
                ) : null}
              </CalendarDayButton>
            );
          },
        }}
      />
      <div aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
        {note ??
          (checkIn && !checkOut
            ? `Check-in ${shortDate(checkIn)}. Now pick your check-out date${minNights > 1 ? ` (at least ${nightsWord(minNights)})` : ''}.`
            : null)}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="line-through">
            15
          </span>
          Taken
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded-xs border border-dashed border-primary/60 bg-primary-tint"
          />
          Check-out only
        </span>
        {nightlyCentavos ? <span>Prices are per night</span> : null}
      </div>
    </div>
  );
}
