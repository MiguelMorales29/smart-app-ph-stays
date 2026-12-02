// The price of a stay in one place (P5-3, D74): nights grouped by price, discounts, fees, the total
// and what is paid now. Used by the unit price card, the phone Reserve bar and (Phase 6) the booking
// form, so the same numbers always read the same way.
import { formatPesos, nightsBetween, type StayQuote } from '@smartapp/core';
import { Separator } from '@smartapp/ui/components/separator';
import { cn } from 'cn';

export interface StayPriceRow {
  readonly id: string;
  readonly label: string;
  readonly amount: string;
  readonly kind: 'night' | 'discount' | 'fee';
}

function nightsWord(count: number): string {
  return `${count} ${count === 1 ? 'night' : 'nights'}`;
}

/** Nights grouped by their price ("₱2,600 × 2 nights"), then discounts and fees, in quote order. */
export function stayPriceRows(quote: StayQuote): StayPriceRow[] {
  const nightGroups = new Map<number, number>();
  for (const line of quote.lines) {
    if (line.kind === 'night') {
      nightGroups.set(line.unit_centavos, (nightGroups.get(line.unit_centavos) ?? 0) + 1);
    }
  }
  const rows: StayPriceRow[] = [...nightGroups.entries()].map(([price, count]) => ({
    id: `night-${price}`,
    label: `${formatPesos(price)} × ${nightsWord(count)}`,
    amount: formatPesos(price * count),
    kind: 'night',
  }));
  for (const line of quote.lines) {
    if (line.kind === 'discount') {
      rows.push({
        id: `discount-${line.sort_order}`,
        label: line.label,
        amount: `−${formatPesos(Math.abs(line.amount_centavos))}`,
        kind: 'discount',
      });
    } else if (line.kind === 'fee') {
      rows.push({
        id: `fee-${line.sort_order}`,
        label: line.quantity > 1 ? `${line.label} × ${line.quantity}` : line.label,
        amount: formatPesos(line.amount_centavos),
        kind: 'fee',
      });
    }
  }
  return rows;
}

/** "₱1,740 now to confirm, ₱4,060 later" — or one line when the whole stay is paid now. */
export function payNowText(quote: StayQuote): string {
  const later = quote.total_centavos - quote.required_centavos;
  if (later <= 0) return `Pay ${formatPesos(quote.total_centavos)} to confirm`;
  return `Pay ${formatPesos(quote.required_centavos)} now to confirm, ${formatPesos(later)} later`;
}

export interface StayPriceSummaryProps {
  readonly quote: StayQuote;
  /** `full`: every line; `total`: the total with nights and the pay-now line only. */
  readonly variant?: 'full' | 'total' | undefined;
  readonly className?: string | undefined;
}

export function StayPriceSummary({ quote, variant = 'full', className }: StayPriceSummaryProps) {
  const nights = nightsBetween(quote.check_in, quote.check_out);
  return (
    <div data-slot="stay-price-summary" className={cn('space-y-3 text-sm', className)}>
      {variant === 'full' ? (
        <>
          <dl className="space-y-2">
            {stayPriceRows(quote).map((row) => (
              <div key={row.id} className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd
                  className={cn(
                    'tabular',
                    row.kind === 'discount' && 'text-[var(--card-link,var(--primary))]',
                  )}
                >
                  {row.amount}
                </dd>
              </div>
            ))}
          </dl>
          <Separator />
        </>
      ) : null}
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-semibold">Total for {nightsWord(nights)}</span>
        <span className="font-heading text-xl font-semibold tabular">
          {formatPesos(quote.total_centavos)}
        </span>
      </div>
      <p className="text-muted-foreground">{payNowText(quote)}</p>
    </div>
  );
}
