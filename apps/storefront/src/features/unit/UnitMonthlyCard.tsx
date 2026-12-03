'use client';

import {
  formatPeso,
  moveInCost,
  rentControlApplies,
  type PropertyContact,
  type PublicUnitLeaseTermsView,
  type WeeklyHours,
} from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { InfoList, type InfoRow } from '@smartapp/ui/compositions/info-list';
import { MessageSquareIcon, ScaleIcon } from 'lucide-react';
import { useState } from 'react';

import { LazyPropertyContactSheet } from '../property/components/LazySheets';
import { formatStayDate } from '../property/stay-words';

export interface UnitMonthlyCardProps {
  readonly unitName: string;
  readonly propertyName: string;
  readonly lease: PublicUnitLeaseTermsView;
  readonly contact: PropertyContact;
  readonly replyHours: WeeklyHours | null;
  /** `bar`: the phone bottom bar with the rent and Ask. */
  readonly variant?: 'card' | 'bar' | undefined;
}

function months(count: number): string {
  return `${count} ${count === 1 ? 'month' : 'months'}`;
}

/**
 * Monthly units (D98): rent first, then what it takes to move in. The reservation fee stays on its own
 * line and out of the total until it is decided whether it is deducted (open question Q2).
 */
export function UnitMonthlyCard({
  unitName,
  propertyName,
  lease,
  contact,
  replyHours,
  variant = 'card',
}: UnitMonthlyCardProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const cost = moveInCost(lease);
  const ask = () => {
    setMounted(true);
    setOpen(true);
  };
  const message = `Hi! Is ${unitName} available from ${formatStayDate(lease.available_from)}? I'd like to ask about moving in.`;
  const sheet = mounted ? (
    <LazyPropertyContactSheet
      open={open}
      onOpenChange={setOpen}
      propertyName={propertyName}
      contact={contact}
      replyHours={replyHours}
      message={message}
      title={`Ask ${propertyName}`}
    />
  ) : null;

  if (variant === 'bar') {
    return (
      <>
        <div className="flex items-center gap-3" data-slot="unit-monthly-bar">
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg leading-tight font-semibold tabular">
              {formatPeso(lease.monthly_rent_centavos)}
              <span className="font-sans text-sm font-normal text-muted-foreground"> a month</span>
            </p>
            <p className="truncate text-xs text-muted-foreground tabular">
              {formatPeso(cost.total_centavos)} to move in
            </p>
          </div>
          <Button
            type="button"
            onClick={ask}
            className="min-h-12 gap-2 px-5 text-base font-semibold"
          >
            <MessageSquareIcon aria-hidden="true" className="size-4" />
            Ask about this unit
          </Button>
        </div>
        {sheet}
      </>
    );
  }

  const rows: InfoRow[] = [
    ...cost.lines.map((line) => ({
      id: line.kind,
      label:
        line.kind === 'first_month'
          ? 'First month'
          : line.kind === 'advance'
            ? `${months(line.months)} advance`
            : `${months(line.months)} deposit`,
      value: formatPeso(line.amount_centavos),
    })),
    ...(cost.reservation_fee_centavos === null
      ? [
          {
            id: 'total',
            label: 'Total to move in',
            value: formatPeso(cost.total_centavos),
            highlight: true,
          },
        ]
      : [
          { id: 'total', label: 'Total to move in', value: formatPeso(cost.total_centavos) },
          {
            id: 'reservation',
            label: 'Reservation fee, paid now',
            value: `−${formatPeso(cost.reservation_fee_centavos)}`,
          },
          {
            id: 'due',
            label: 'Left to pay at move-in',
            value: formatPeso(cost.due_at_move_in_centavos),
            highlight: true,
          },
        ]),
  ];

  return (
    <div
      data-slot="unit-monthly-card"
      className="space-y-4 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm"
    >
      <div>
        <p className="font-heading text-2xl font-semibold tabular">
          {formatPeso(lease.monthly_rent_centavos)}
          <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
            a month
          </span>
        </p>
        <p className="text-sm text-muted-foreground">
          Available from {formatStayDate(lease.available_from)} · at least{' '}
          {months(lease.min_lease_months)}
        </p>
      </div>
      <InfoList rows={rows} />
      {cost.reservation_fee_centavos !== null ? (
        <p className="text-sm text-muted-foreground tabular">
          Pay the {formatPeso(cost.reservation_fee_centavos)} reservation fee now to hold the unit.
          It is taken off your move-in total.
        </p>
      ) : null}
      {rentControlApplies(lease.monthly_rent_centavos) ? (
        <p className="flex items-start gap-2 rounded-xl bg-muted px-3.5 py-3 text-sm">
          <ScaleIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-[var(--card-link,var(--primary))]"
          />
          Under the Rent Control Act, rents of ₱10,000 a month or less can ask for at most 1 month
          advance and 2 months deposit.
        </p>
      ) : null}
      <Button type="button" onClick={ask} className="min-h-12 w-full gap-2 text-base font-semibold">
        <MessageSquareIcon aria-hidden="true" className="size-4" />
        Ask about this unit
      </Button>
      {sheet}
    </div>
  );
}
