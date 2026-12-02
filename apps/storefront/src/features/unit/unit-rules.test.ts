import { calendarDate, centavos } from '@smartapp/core';
import { describe, expect, it } from 'vitest';

import { nightlyPriceFor, quoteProblemText, takenNightsFrom } from './unit-rules';

const calendar = {
  unit_id: 'dec0de10-0005-4000-8000-000000000001',
  window_start: calendarDate('2026-12-10'),
  window_end: calendarDate('2027-12-10'),
  taken_ranges: [{ start: calendarDate('2026-12-15'), end: calendarDate('2026-12-17') }],
  weekday_rates: [{ iso_weekday: 5, nightly_centavos: centavos(320_000) }],
  rate_overrides: [
    {
      during: { start: calendarDate('2026-12-24'), end: calendarDate('2026-12-26') },
      nightly_centavos: centavos(450_000),
      label: 'Christmas',
    },
  ],
};

describe('unit rules', () => {
  it('lists taken nights and prices nights like quoteStay', () => {
    expect(takenNightsFrom(calendar)).toEqual(['2026-12-15', '2026-12-16']);
    expect(nightlyPriceFor(calendar, 260_000, calendarDate('2026-12-24'))).toBe(450_000);
    expect(nightlyPriceFor(calendar, 260_000, calendarDate('2026-12-11'))).toBe(320_000);
    expect(nightlyPriceFor(calendar, 260_000, calendarDate('2026-12-14'))).toBe(260_000);
  });

  it('explains refused dates in plain words', () => {
    const terms = { min_nights: 2, max_nights: 14, advance_notice_days: 1, max_guests: 4 };
    expect(quoteProblemText('dates_taken', null, terms).message).toBe(
      'Those dates are taken. Pick other dates.',
    );
    expect(quoteProblemText('not_allowed', 'min_nights', terms).message).toBe(
      'Stays here are at least 2 nights.',
    );
  });
});
