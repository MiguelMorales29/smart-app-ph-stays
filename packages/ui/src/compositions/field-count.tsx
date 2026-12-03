import type { ReactNode } from 'react';
import { Label } from '@smartapp/ui/components/label';
import { cn } from '@smartapp/ui/lib/utils';

/**
 * A field label with the characters used so far ("Title 12/40", ported from the food app's
 * CountedLabel). The count turns red at the limit; screen readers hear it through the field's
 * maxLength instead.
 */
export function FieldCount({
  htmlFor,
  children,
  used,
  max,
  className,
}: {
  readonly htmlFor: string;
  readonly children: ReactNode;
  readonly used: number;
  readonly max: number;
  readonly className?: string | undefined;
}) {
  return (
    <div
      data-slot="field-count"
      className={cn('flex items-baseline justify-between gap-2', className)}
    >
      <Label htmlFor={htmlFor}>{children}</Label>
      <span
        aria-hidden="true"
        className={cn(
          'text-xs tabular',
          used >= max ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        {used}/{max}
      </span>
    </div>
  );
}

/** Empty text is stored as null, so "no title" and "" never differ. */
export function orNull(text: string): string | null {
  return text.trim() ? text : null;
}
