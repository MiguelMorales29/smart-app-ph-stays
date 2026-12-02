'use client';

import type { PropertyContact, WeeklyHours } from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { MessageSquareIcon } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';

import { LazyPropertyContactSheet } from './LazySheets';

export interface GuestActionBarProps {
  /** Optional price on the left (phone Reserve bar): the stay total once dates are picked. */
  readonly price?: ReactNode;
  readonly primary?:
    | {
        readonly label: string;
        readonly icon?: ReactNode;
        readonly href?: string | undefined;
        readonly onClick?: (() => void) | undefined;
        readonly disabled?: boolean | undefined;
      }
    | undefined;
  readonly contact: {
    readonly propertyName: string;
    readonly contact: PropertyContact;
    readonly replyHours: WeeklyHours | null;
    readonly label?: string | undefined;
    readonly message?: string | undefined;
  };
}

/**
 * The guest's buttons (P5-3, generalised from PropertyActionBar): one main action (Check dates,
 * Reserve) and a message button that opens the contact sheet, optionally with a prefilled question.
 * Without a main action the message button becomes the main one.
 */
export function GuestActionBar({ price, primary, contact }: GuestActionBarProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const messageLabel = contact.label ?? 'Message';

  const primaryButton = primary ? (
    primary.href ? (
      <Button
        nativeButton={false}
        render={
          primary.href.startsWith('#') ? <a href={primary.href} /> : <Link href={primary.href} />
        }
        className="min-h-12 flex-1 gap-2 px-4 text-base font-semibold"
      >
        {primary.icon}
        {primary.label}
      </Button>
    ) : (
      <Button
        type="button"
        onClick={primary.onClick}
        disabled={primary.disabled}
        className="min-h-12 flex-1 gap-2 px-4 text-base font-semibold"
      >
        {primary.icon}
        {primary.label}
      </Button>
    )
  ) : null;

  return (
    <>
      <div data-slot="guest-action-bar" className="flex items-center gap-2.5">
        {price ? <div className="min-w-0 flex-1">{price}</div> : null}
        {primaryButton}
        <Button
          type="button"
          variant={primary ? 'outline' : 'default'}
          aria-label={price ? messageLabel : undefined}
          onClick={() => {
            setMounted(true);
            setOpen(true);
          }}
          className={
            primary
              ? 'min-h-12 shrink-0 gap-2 px-4 text-base font-medium'
              : 'min-h-12 flex-1 gap-2 px-4 text-base font-semibold'
          }
        >
          <MessageSquareIcon aria-hidden="true" className="size-4" />
          {price ? <span className="sr-only sm:not-sr-only">{messageLabel}</span> : messageLabel}
        </Button>
      </div>

      {mounted ? (
        <LazyPropertyContactSheet
          open={open}
          onOpenChange={setOpen}
          propertyName={contact.propertyName}
          contact={contact.contact}
          replyHours={contact.replyHours}
          message={contact.message}
          title={contact.message ? `Ask ${contact.propertyName}` : undefined}
        />
      ) : null}
    </>
  );
}
