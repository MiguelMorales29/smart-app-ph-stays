import { describe, expect, it } from 'vitest';

import { moveInCost, rentControlApplies } from './move-in.js';

describe('moveInCost (D98)', () => {
  it('adds advance and deposit, and takes the reservation fee off what is left (D105)', () => {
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
    expect(cost.due_at_move_in_centavos).toBe(3_900_000);
  });

  it('never takes off more than the move-in total', () => {
    const cost = moveInCost({
      monthly_rent_centavos: 500_000,
      advance_months: 1,
      deposit_months: 0,
      reservation_fee_centavos: 900_000,
    });
    expect(cost.reservation_fee_centavos).toBe(500_000);
    expect(cost.due_at_move_in_centavos).toBe(0);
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
    expect(cost.due_at_move_in_centavos).toBe(960_000);
  });

  it('applies RA 9653 at ₱10,000 a month or less', () => {
    expect(rentControlApplies(1_000_000)).toBe(true);
    expect(rentControlApplies(1_000_100)).toBe(false);
  });
});
