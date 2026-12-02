import { describe, expect, it } from 'vitest';

import { moveInCost, rentControlApplies } from './move-in.js';

describe('moveInCost (D98)', () => {
  it('adds advance and deposit, keeps the reservation fee apart', () => {
    const cost = moveInCost({
      monthly_rent_centavos: 1_400_000,
      advance_months: 1,
      deposit_months: 2,
      reservation_fee_centavos: 300_000,
    });
    expect(cost.lines.map((l) => [l.kind, l.amount_centavos])).toEqual([
      ['advance', 1_400_000],
      ['deposit', 2_800_000],
    ]);
    expect(cost.total_centavos).toBe(4_200_000);
    expect(cost.reservation_fee_centavos).toBe(300_000);
  });

  it('asks for the first month when there is no advance, and drops a zero fee', () => {
    const cost = moveInCost({
      monthly_rent_centavos: 480_000,
      advance_months: 0,
      deposit_months: 1,
      reservation_fee_centavos: 0,
    });
    expect(cost.lines[0]?.kind).toBe('first_month');
    expect(cost.total_centavos).toBe(960_000);
    expect(cost.reservation_fee_centavos).toBeNull();
  });

  it('applies RA 9653 at ₱10,000 a month or less', () => {
    expect(rentControlApplies(1_000_000)).toBe(true);
    expect(rentControlApplies(1_000_100)).toBe(false);
  });
});
