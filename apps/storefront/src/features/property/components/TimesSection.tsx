import type { PropertyView } from '@smartapp/core';
import { InfoList, type InfoRow } from '@smartapp/ui/compositions/info-list';
import { CalendarClockIcon, Clock3Icon, EyeIcon } from 'lucide-react';

import { formatSpecialDays, formatWeeklyHoursSummary } from '../property-rules';

export interface TimesSectionProps {
  readonly property: PropertyView['property'];
  /** Upcoming special days (R-2b): holidays, events, days off. */
  readonly specialDays?: PropertyView['special_days'] | undefined;
}

const ICON = 'size-4 text-[var(--card-link,var(--property-10-text))]';

/** Times (part 12): reply hours, viewing hours and special days in plain words (InfoList, K2). */
export function TimesSection({ property, specialDays = [] }: TimesSectionProps) {
  // G4: the host card already says how fast the owner replies; "Replies any time" (no hours set)
  // only repeated it in other words, so Times shows reply hours only when the owner set them.
  const replyText = formatWeeklyHoursSummary(property.reply_hours, 'reply');
  const replySummary = replyText === 'Replies any time' ? null : replyText;
  const viewingSummary = formatWeeklyHoursSummary(property.viewing_hours, 'viewing');
  const special = formatSpecialDays(specialDays);

  const rows: InfoRow[] = [];
  if (replySummary) {
    rows.push({
      id: 'replies',
      icon: <Clock3Icon aria-hidden="true" className={ICON} />,
      label: replySummary,
    });
  }
  if (viewingSummary) {
    rows.push({
      id: 'viewings',
      icon: <EyeIcon aria-hidden="true" className={ICON} />,
      label: viewingSummary,
    });
  }
  if (special.length > 0) {
    rows.push({
      id: 'special',
      icon: <CalendarClockIcon aria-hidden="true" className={ICON} />,
      label: 'Special days',
      description: special.map((day) => (
        <span key={day.key} className="block tabular">
          <span className="font-medium text-card-foreground">{day.when}</span> · {day.what}
        </span>
      )),
    });
  }
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="times-heading" data-slot="times-section" className="space-y-4">
      <h2 id="times-heading" className="font-heading text-xl font-semibold tracking-tight">
        Times
      </h2>
      <InfoList wrap rows={rows} className="rounded-2xl" />
    </section>
  );
}
