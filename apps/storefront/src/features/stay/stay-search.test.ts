import { describe, expect, it } from 'vitest';

import { parseStaySearch, stayQuery, withStay } from './stay-search';

describe('stay search in the address (D97)', () => {
  it('reads dates and guests, and keeps them in links', () => {
    const search = parseStaySearch({ in: '2026-12-12', out: '2026-12-14', adults: '3' });
    expect(search).toEqual({
      checkIn: '2026-12-12',
      checkOut: '2026-12-14',
      adults: 3,
      children: 0,
    });
    expect(stayQuery(search)).toBe('in=2026-12-12&out=2026-12-14&adults=3');
    expect(withStay('/ulap-suites/book', search, { unit: 'studio-fog' })).toBe(
      '/ulap-suites/book?in=2026-12-12&out=2026-12-14&adults=3&unit=studio-fog',
    );
  });

  it('drops a backwards or broken range instead of guessing', () => {
    expect(parseStaySearch({ in: '2026-12-14', out: '2026-12-12' }).checkIn).toBeNull();
    expect(parseStaySearch({ in: 'soon', out: '2026-12-12' }).checkOut).toBeNull();
    expect(parseStaySearch(new URLSearchParams('adults=0')).adults).toBe(2);
    expect(withStay('/x', parseStaySearch({}))).toBe('/x');
  });
});
