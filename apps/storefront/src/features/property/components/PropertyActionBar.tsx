'use client';

import type { PropertyContact, WeeklyHours } from '@smartapp/core';
import { CalendarIcon } from 'lucide-react';

import { useDatesOpenHref } from '../../stay/use-stay-search';
import { GuestActionBar } from './GuestActionBar';

export interface PropertyActionBarProps {
  readonly slug: string;
  readonly propertyName: string;
  readonly checkDatesHref: string | null;
  readonly contact: PropertyContact;
  readonly replyHours: WeeklyHours | null;
}

/**
 * Sticky action bar on phones & tablets (<1024 px, part 15, D76, D97): "Check dates" opens the
 * dates-first sheet (or a unit page for single-unit places) and "Message" the contact sheet.
 */
export function PropertyActionBar({
  slug,
  propertyName,
  checkDatesHref,
  contact,
  replyHours,
}: PropertyActionBarProps) {
  const datesHref = useDatesOpenHref(slug);
  const href = checkDatesHref === '#units' ? datesHref : checkDatesHref;
  return (
    <GuestActionBar
      primary={
        href
          ? {
              label: 'Check dates',
              icon: <CalendarIcon aria-hidden="true" className="size-4" />,
              href,
            }
          : undefined
      }
      contact={{ propertyName, contact, replyHours }}
    />
  );
}
