import { centavos, type Centavos } from '../money/index.js';

export interface MoveInTerms {
  readonly monthly_rent_centavos: number;
  readonly advance_months: number;
  readonly deposit_months: number;
  readonly reservation_fee_centavos: number;
}

export interface MoveInLine {
  readonly kind: 'advance' | 'first_month' | 'deposit';
  readonly months: number;
  readonly amount_centavos: Centavos;
}

export interface MoveInCost {
  readonly lines: readonly MoveInLine[];
  /** Advance (or the first month) plus deposit: what the tenant pays to move in. */
  readonly total_centavos: Centavos;
  /**
   * Paid now to hold the unit, and taken off the move-in payment (D105, Q2): Philippine leases
   * usually turn it into part of the advance or deposit, and charging it on top could pass the Rent
   * Control cap of 1 month advance and 2 months deposit.
   */
  readonly reservation_fee_centavos: Centavos | null;
  /** What is left to pay at move-in: the total less the reservation fee (never below zero). */
  readonly due_at_move_in_centavos: Centavos;
}

/** RA 9653 coverage: residential units at ₱10,000 a month or less (extended through 31 Dec 2026). */
export const RENT_CONTROL_MAX_RENT_CENTAVOS = 1_000_000;

/** The move-in payment for a monthly unit (D98). */
export function moveInCost(terms: MoveInTerms): MoveInCost {
  const rent = terms.monthly_rent_centavos;
  const lines: MoveInLine[] = [];
  if (terms.advance_months > 0) {
    lines.push({
      kind: 'advance',
      months: terms.advance_months,
      amount_centavos: centavos(rent * terms.advance_months),
    });
  } else {
    lines.push({ kind: 'first_month', months: 1, amount_centavos: centavos(rent) });
  }
  if (terms.deposit_months > 0) {
    lines.push({
      kind: 'deposit',
      months: terms.deposit_months,
      amount_centavos: centavos(rent * terms.deposit_months),
    });
  }
  const total = lines.reduce((sum, line) => sum + line.amount_centavos, 0);
  const fee = Math.min(Math.max(terms.reservation_fee_centavos, 0), total);
  return {
    lines,
    total_centavos: centavos(total),
    reservation_fee_centavos: fee > 0 ? centavos(fee) : null,
    due_at_move_in_centavos: centavos(total - fee),
  };
}

/** True when RA 9653's cap on advance (1 month) and deposit (2 months) applies to this rent. */
export function rentControlApplies(monthlyRentCentavos: number): boolean {
  return monthlyRentCentavos <= RENT_CONTROL_MAX_RENT_CENTAVOS;
}
