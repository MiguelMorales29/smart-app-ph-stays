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
   * Paid to hold the unit; kept apart and not added to the total until it is decided whether it is
   * deducted from the move-in payment (D98, open question Q2).
   */
  readonly reservation_fee_centavos: Centavos | null;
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
  return {
    lines,
    total_centavos: centavos(total),
    reservation_fee_centavos:
      terms.reservation_fee_centavos > 0 ? centavos(terms.reservation_fee_centavos) : null,
  };
}

/** True when RA 9653's cap on advance (1 month) and deposit (2 months) applies to this rent. */
export function rentControlApplies(monthlyRentCentavos: number): boolean {
  return monthlyRentCentavos <= RENT_CONTROL_MAX_RENT_CENTAVOS;
}
