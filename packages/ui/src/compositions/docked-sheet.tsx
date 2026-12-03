'use client';

import type { ReactNode } from 'react';
import { ChevronLeftIcon, XIcon } from 'lucide-react';
import { Button } from '@smartapp/ui/components/button';
import { Drawer, DrawerContent, DrawerTitle } from '@smartapp/ui/components/drawer';
import { ScrollHint } from '@smartapp/ui/compositions/scroll-hint';
import { cssVars } from '@smartapp/ui/lib/css-vars';
import { cn } from '@smartapp/ui/lib/utils';

/** The three heights of a docked sheet, as parts of the screen (D100). */
export const DOCKED_SNAPS = [0.35, 0.55, 0.85] as const;
export type DockedSnap = (typeof DOCKED_SNAPS)[number];

function isDockedSnap(value: unknown): value is DockedSnap {
  return DOCKED_SNAPS.some((snap) => snap === value);
}

export interface DockedSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly snap: DockedSnap;
  readonly onSnapChange: (snap: DockedSnap) => void;
  readonly title: string;
  /** Shows a Back button before the title (a part's panel goes back to the list). */
  readonly onBack?: (() => void) | undefined;
  /** Space kept free under the sheet, e.g. the dock's height ("4.5rem"). */
  readonly bottomOffset?: string | undefined;
  readonly children: ReactNode;
  readonly className?: string | undefined;
}

/**
 * A phone sheet that docks between the page and the bottom dock instead of covering the page
 * (Your Smart App, D100): our Base UI drawer, not modal, with snap points at 35, 55 and 85 % of the
 * screen. The page behind stays usable; the owner reads the parent's `snap` to keep the page above
 * the sheet in view.
 */
export function DockedSheet({
  open,
  onOpenChange,
  snap,
  onSnapChange,
  title,
  onBack,
  bottomOffset = '0px',
  children,
  className,
}: DockedSheetProps) {
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      modal={false}
      // Taps on the dock or the page never close it; only Close or a swipe does.
      disablePointerDismissal
      showSwipeHandle
      snapPoints={[...DOCKED_SNAPS]}
      snapToSequentialPoints
      snapPoint={snap}
      onSnapPointChange={(next) => {
        if (isDockedSnap(next)) onSnapChange(next);
      }}
    >
      <DrawerContent
        data-slot="docked-sheet"
        className={cn(
          'overflow-hidden shadow-lg data-[swipe-direction=down]:bottom-(--docked-offset)',
          className,
        )}
        style={cssVars({
          '--docked-offset': bottomOffset,
          '--drawer-content-max-height': `calc(100dvh - ${bottomOffset})`,
          '--sheet-lift': `calc(${(1 - snap) * 100}dvh + ${bottomOffset})`,
        })}
      >
        <div className="flex min-h-12 shrink-0 items-center gap-1 border-b border-border px-2">
          {onBack ? (
            <Button variant="ghost" size="icon" className="size-11" onClick={onBack}>
              <ChevronLeftIcon aria-hidden="true" />
              <span className="sr-only">Back</span>
            </Button>
          ) : (
            <span className="w-2" aria-hidden="true" />
          )}
          <DrawerTitle className="min-w-0 flex-1 truncate font-heading text-base font-semibold">
            {title}
          </DrawerTitle>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            onClick={() => onOpenChange(false)}
          >
            <XIcon aria-hidden="true" />
            <span className="sr-only">Close</span>
          </Button>
        </div>
        <ScrollHint className="drawer-snap-room">{children}</ScrollHint>
      </DrawerContent>
    </Drawer>
  );
}
