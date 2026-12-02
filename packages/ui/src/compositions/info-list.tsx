import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@smartapp/ui/components/item';
import { cn } from 'cn';
import type { ReactNode } from 'react';

export interface InfoRow {
  readonly id: string;
  readonly icon?: ReactNode | undefined;
  readonly label: string;
  /** Optional badge beside the label (e.g. a Today pill). */
  readonly badge?: ReactNode | undefined;
  /** Optional secondary line under the label (address, handle, note), or richer content (a list). */
  readonly description?: ReactNode;
  /** Right-aligned value (hours, price, status). */
  readonly value?: ReactNode | undefined;
  /** Optional tappable link (phone, Messenger, map). */
  readonly href?: string | undefined;
  readonly external?: boolean | undefined;
  /** Highlights today's or the active row. */
  readonly highlight?: boolean | undefined;
}

/**
 * Label and value rows in one bordered card group (hours, contact, booking summaries).
 * `wrap` keeps long descriptions whole (guest pages); in a narrow card the value moves under the
 * label instead of squeezing it (K3).
 */
export function InfoList({
  rows,
  wrap = false,
  className,
}: {
  readonly rows: readonly InfoRow[];
  readonly wrap?: boolean | undefined;
  readonly className?: string | undefined;
}) {
  if (rows.length === 0) return null;

  return (
    <ItemGroup
      data-slot="info-list"
      className={cn(
        '@container/info-list gap-0 overflow-hidden rounded-xl border border-border bg-card text-card-foreground has-data-[size=sm]:gap-0',
        className,
      )}
    >
      {rows.map((row, index) => (
        <div
          key={row.id}
          role="listitem"
          className={index > 0 ? 'border-t border-border' : undefined}
        >
          <Item
            size="sm"
            data-highlight={row.highlight ? '' : undefined}
            className={cn(
              'min-h-11 rounded-none data-highlight:bg-primary-tint data-highlight:font-semibold data-highlight:text-foreground',
              wrap && 'items-start py-3',
            )}
            render={
              row.href ? (
                <a
                  href={row.href}
                  target={row.external ? '_blank' : undefined}
                  rel={row.external ? 'noopener noreferrer' : undefined}
                />
              ) : undefined
            }
          >
            {row.icon ? (
              <ItemMedia variant="icon" className={wrap ? 'mt-0.5' : undefined}>
                {row.icon}
              </ItemMedia>
            ) : null}
            <ItemContent className="min-w-0">
              <ItemTitle className="line-clamp-none flex-wrap">
                {row.label}
                {row.badge}
              </ItemTitle>
              {row.description ? (
                <ItemDescription className={wrap ? 'line-clamp-none' : 'truncate'}>
                  {row.description}
                </ItemDescription>
              ) : null}
            </ItemContent>
            {row.value ? (
              <ItemActions className="text-right text-sm tabular @max-[16rem]/info-list:basis-full @max-[16rem]/info-list:ps-9 @max-[16rem]/info-list:text-left">
                {row.value}
              </ItemActions>
            ) : null}
          </Item>
        </div>
      ))}
    </ItemGroup>
  );
}
