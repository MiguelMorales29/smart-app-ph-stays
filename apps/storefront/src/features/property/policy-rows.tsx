import type { PropertyView } from '@smartapp/core';
import type { InfoRow } from '@smartapp/ui/compositions/info-list';
import { CalendarX2Icon, ClockIcon, IdCardIcon } from 'lucide-react';

import { formatWallTime12h, guestCancellationCopy } from './property-rules';

export const GUEST_ROW_ICON = 'size-4 text-[var(--card-link,var(--property-10-text))]';

type PolicyProperty = Pick<
  PropertyView['property'],
  | 'checkin_time'
  | 'checkout_time'
  | 'cancellation_preset'
  | 'cancellation_note'
  | 'rebook_min_days'
  | 'rebook_within_months'
  | 'guest_ids_required'
  | 'guest_list_due_hours'
>;

/** The stay policy rows (times, cancellation, IDs) shared by the property page and the unit page. */
export function stayPolicyRows(
  property: PolicyProperty,
  extra: readonly InfoRow[] = [],
): InfoRow[] {
  const cancellation = guestCancellationCopy(property);
  const rows: InfoRow[] = [
    ...extra,
    {
      id: 'times',
      icon: <ClockIcon aria-hidden="true" className={GUEST_ROW_ICON} />,
      label: 'Check-in and check-out',
      description: `Check-in from ${formatWallTime12h(property.checkin_time)} · Check-out by ${formatWallTime12h(property.checkout_time)}`,
    },
    {
      id: 'cancellation',
      icon: <CalendarX2Icon aria-hidden="true" className={GUEST_ROW_ICON} />,
      label: `Cancellation · ${cancellation.label}`,
      description: cancellation.summary,
    },
  ];
  if (property.guest_ids_required) {
    rows.push({
      id: 'ids',
      icon: <IdCardIcon aria-hidden="true" className={GUEST_ROW_ICON} />,
      label: 'IDs are asked before arrival',
      description: `Send your guest list and valid IDs at least ${property.guest_list_due_hours} hours before check-in.`,
    });
  }
  return rows;
}
