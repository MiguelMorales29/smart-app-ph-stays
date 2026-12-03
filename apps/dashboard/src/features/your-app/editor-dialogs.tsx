import { CircleAlertIcon, TriangleAlertIcon } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { EDITOR_PART_NAMES, type PageChangeItem } from '@smartapp/core';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@smartapp/ui/components/alert-dialog';
import { Button } from '@smartapp/ui/components/button';
import { AppSheet } from '@smartapp/ui/compositions/app-sheet';
import { AsyncButton, type AsyncButtonState } from '@smartapp/ui/compositions/async-button';

/** Something that stops publishing, with the place to fix it. */
export interface PublishBlocker {
  readonly id: string;
  readonly text: string;
  readonly fix: { readonly label: string; readonly to: string } | null;
}

/** Publish sheet (P5-5): what changes, in plain words; what blocks publishing; gentle warnings. */
export function PublishSheet({
  open,
  onOpenChange,
  changes,
  blockers,
  warnings,
  state,
  onPublish,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly changes: readonly PageChangeItem[];
  readonly blockers: readonly PublishBlocker[];
  readonly warnings: readonly string[];
  readonly state: AsyncButtonState;
  readonly onPublish: () => void;
}) {
  return (
    <AppSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Publish your page"
      description="Guests see these changes as soon as you publish."
      footer={
        <AsyncButton
          className="min-h-11 w-full"
          state={state}
          disabled={blockers.length > 0}
          onClick={onPublish}
        >
          Publish page
        </AsyncButton>
      }
    >
      <div className="flex flex-col gap-4" data-slot="publish-sheet">
        {blockers.length > 0 ? (
          <ul className="flex flex-col gap-2" aria-label="Fix these first">
            {blockers.map((blocker) => (
              <li
                key={blocker.id}
                className="flex items-start gap-2 rounded-xl border border-border bg-danger-tint p-3 text-sm text-foreground"
              >
                <CircleAlertIcon
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                />
                <span className="flex-1">{blocker.text}</span>
                {blocker.fix ? (
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={<Link to={blocker.fix.to} />}
                  >
                    {blocker.fix.label}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        <section aria-labelledby="publish-changes-title" className="flex flex-col gap-2">
          <h3 id="publish-changes-title" className="text-sm font-medium text-muted-foreground">
            What changes
          </h3>
          {changes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing new since you last published.</p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {changes.map((change, index) => (
                <li key={`${change.part}-${index}`} className="px-4 py-3 text-sm">
                  <span className="block text-muted-foreground">
                    {EDITOR_PART_NAMES[change.part]}
                  </span>
                  <span className="block text-foreground">{change.words}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {warnings.length > 0 ? (
          <ul className="flex flex-col gap-2" aria-label="You can still publish">
            {warnings.map((warning) => (
              <li
                key={warning}
                className="flex items-start gap-2 rounded-xl bg-warning-tint p-3 text-sm text-foreground"
              >
                <TriangleAlertIcon
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-warning"
                />
                {warning}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </AppSheet>
  );
}

export function DiscardDialog({
  open,
  onOpenChange,
  onDiscard,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onDiscard: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard your draft?</AlertDialogTitle>
          <AlertDialogDescription>
            Your page goes back to what guests see now. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Discard draft
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A save from an older copy (another tab or phone changed the page first). */
export function ConflictDialog({
  open,
  onLoadNewer,
  onKeepMine,
}: {
  readonly open: boolean;
  readonly onLoadNewer: () => void;
  readonly onKeepMine: () => void;
}) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent data-slot="conflict-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Your page changed on another device</AlertDialogTitle>
          <AlertDialogDescription>
            Someone saved this page somewhere else while you were editing. Load their newer copy, or
            keep yours and save it over theirs.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onKeepMine}>Keep mine</AlertDialogCancel>
          <AlertDialogAction onClick={onLoadNewer}>Load the newer one</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
