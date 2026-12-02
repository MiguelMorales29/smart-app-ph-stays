import { calendarDate } from '@smartapp/core';
import { describe, expect, it } from 'vitest';

import { formatManilaStayRangeShort, formatStayDate, nightsCount } from './stay-words';

describe('stay words', () => {
  it('writes ranges the short way', () => {
    expect(formatManilaStayRangeShort(calendarDate('2026-12-12'), calendarDate('2026-12-14'))).toBe(
      '12–14 Dec',
    );
    expect(formatManilaStayRangeShort(calendarDate('2026-12-30'), calendarDate('2027-01-02'))).toBe(
      '30 Dec – 2 Jan',
    );
    expect(formatStayDate(calendarDate('2026-12-12'))).toBe('Sat, 12 Dec');
    expect(nightsCount(calendarDate('2026-12-12'), calendarDate('2026-12-13'))).toBe('1 night');
  });
});
