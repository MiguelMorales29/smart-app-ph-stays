import { nightsBetween, type CalendarDate } from '@smartapp/core';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parts(date: CalendarDate) {
  const d = new Date(`${date}T00:00:00Z`);
  return {
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()] ?? '',
    weekday: WEEKDAYS[d.getUTCDay()] ?? '',
  };
}

/** "12–14 Dec" or "30 Dec – 2 Jan": the chip on the property page. */
export function formatManilaStayRangeShort(checkIn: CalendarDate, checkOut: CalendarDate): string {
  const a = parts(checkIn);
  const b = parts(checkOut);
  return a.month === b.month
    ? `${a.day}–${b.day} ${a.month}`
    : `${a.day} ${a.month} – ${b.day} ${b.month}`;
}

/** "Fri, 12 Dec": one date in full. */
export function formatStayDate(date: CalendarDate): string {
  const p = parts(date);
  return `${p.weekday}, ${p.day} ${p.month}`;
}

export function nightsCount(checkIn: CalendarDate, checkOut: CalendarDate): string {
  const n = nightsBetween(checkIn, checkOut);
  return `${n} ${n === 1 ? 'night' : 'nights'}`;
}
