import { createElement, useState } from 'react';
import { CheckCircle2Icon, CircleIcon, XIcon } from 'lucide-react';
import type { EditorPart, PropertyPageDraft } from '@smartapp/core';
import { Button } from '@smartapp/ui/components/button';
import { Switch } from '@smartapp/ui/components/switch';
import { RowGroup } from '@smartapp/ui/compositions/grouped-rows';
import { cn } from '@smartapp/ui/lib/utils';

import { PART_GROUPS, PART_ICONS, partName, partNeedsYou, partSummary, partSwitch } from './parts';

const TIP_KEY = 'smartapp.your-app.tip-closed';

function readTipClosed(): boolean {
  try {
    return window.localStorage.getItem(TIP_KEY) === '1';
  } catch {
    return false;
  }
}

export interface QuickStartStep {
  readonly id: 'logo' | 'style' | 'publish';
  readonly label: string;
  readonly done: boolean;
  readonly onClick: () => void;
}

/** The 3-step quick start (D100): logo, style, publish. Shown until every step is done. */
function QuickStart({ steps }: { readonly steps: readonly QuickStartStep[] }) {
  if (steps.every((step) => step.done)) return null;
  const doneCount = steps.filter((step) => step.done).length;
  return (
    <section
      data-slot="quick-start"
      aria-labelledby="quick-start-title"
      className="rounded-2xl border border-border bg-primary-tint p-4"
    >
      <h2 id="quick-start-title" className="font-heading text-base font-semibold text-foreground">
        Get your page ready
      </h2>
      <p className="text-sm text-foreground">
        {doneCount} of {steps.length} done
      </p>
      <ol className="mt-3 flex flex-col gap-1">
        {steps.map((step) => (
          <li key={step.id}>
            <button
              type="button"
              onClick={step.onClick}
              className="press flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left text-sm text-foreground outline-none hover-hover:hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {step.done ? (
                <CheckCircle2Icon aria-hidden="true" className="size-5 text-success" />
              ) : (
                <CircleIcon aria-hidden="true" className="size-5 text-muted-foreground" />
              )}
              <span className={cn('flex-1', step.done && 'text-muted-foreground line-through')}>
                {step.label}
              </span>
              <span className="sr-only">{step.done ? 'Done' : 'Not done yet'}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Every part of the page in 5 groups (D100): icon, name, its value in one line, a dot when it still
 * needs the owner, and a show or hide switch where the part can be hidden.
 */
export function PartsList({
  draft,
  selected,
  quickStart,
  onSelect,
  onHover,
  onToggle,
}: {
  readonly draft: PropertyPageDraft;
  readonly selected: EditorPart | null;
  readonly quickStart: readonly QuickStartStep[];
  readonly onSelect: (part: EditorPart) => void;
  readonly onHover: (part: EditorPart | null) => void;
  readonly onToggle: (part: EditorPart, on: boolean) => void;
}) {
  const [tipClosed, setTipClosed] = useState(readTipClosed);
  const closeTip = () => {
    setTipClosed(true);
    try {
      window.localStorage.setItem(TIP_KEY, '1');
    } catch {
      // Private mode: the tip shows again next time.
    }
  };

  return (
    <div data-slot="parts-list" className="flex flex-col gap-5 p-4">
      <QuickStart steps={quickStart} />
      {tipClosed ? null : (
        <div className="flex items-start gap-2 rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">
          <p className="flex-1">
            Tap a part here or on the preview to change it. Every change saves itself, and guests
            see it when you publish.
          </p>
          <Button variant="ghost" size="icon" className="-m-1 size-9" onClick={closeTip}>
            <XIcon aria-hidden="true" />
            <span className="sr-only">Close tip</span>
          </Button>
        </div>
      )}
      {PART_GROUPS.map((group) => (
        <RowGroup key={group.title} title={group.title}>
          {group.parts.map((part) => {
            const shown = partSwitch(part, draft);
            const needsYou = partNeedsYou(part, draft);
            return (
              <div
                key={part}
                data-part={part}
                className={cn('flex items-center', selected === part && 'bg-primary-tint')}
                onPointerEnter={() => onHover(part)}
                onPointerLeave={() => onHover(null)}
              >
                <button
                  type="button"
                  onClick={() => onSelect(part)}
                  aria-current={selected === part ? 'true' : undefined}
                  className="press flex min-h-13 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left outline-none hover-hover:hover:bg-muted/60 focus-visible:bg-muted pointer-fine:min-h-12"
                >
                  <span aria-hidden="true" className="text-muted-foreground [&_svg]:size-5">
                    {createElement(PART_ICONS[part])}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base text-foreground pointer-fine:text-sm">
                      {partName(part)}
                    </span>
                    <span
                      className={cn(
                        'block truncate text-sm text-muted-foreground',
                        shown === false && 'italic',
                      )}
                    >
                      {shown === false ? 'Hidden from guests' : partSummary(part, draft)}
                    </span>
                  </span>
                  {needsYou ? (
                    <span
                      className="size-2 shrink-0 rounded-full bg-primary"
                      aria-label="Needs you"
                    />
                  ) : null}
                </button>
                {shown === null ? null : (
                  <span className="pe-4">
                    <Switch
                      checked={shown}
                      onCheckedChange={(on) => onToggle(part, on)}
                      aria-label={`Show ${partName(part)}`}
                    />
                  </span>
                )}
              </div>
            );
          })}
        </RowGroup>
      ))}
    </div>
  );
}
