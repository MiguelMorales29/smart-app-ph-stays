import {
  ArrowLeftIcon,
  CloudOffIcon,
  EllipsisIcon,
  EyeIcon,
  LaptopIcon,
  RocketIcon,
  SmartphoneIcon,
  Redo2Icon,
  Undo2Icon,
} from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@smartapp/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@smartapp/ui/components/dropdown-menu';
import { SegmentedControl } from '@smartapp/ui/compositions/segmented-control';
import { cn } from '@smartapp/ui/lib/utils';

import type { PreviewDevice } from './preview-frame';
import type { SaveStatus } from './use-editor-draft';

export function statusText(status: SaveStatus, count: number): string {
  switch (status) {
    case 'live':
      return 'Live';
    case 'draft':
      return count === 1 ? 'Draft, 1 change' : `Draft, ${count} changes`;
    case 'saving':
      return 'Saving…';
    case 'offline':
      return "Offline. Changes save when you're back.";
    case 'failed':
      return "Didn't save. Trying again…";
    case 'conflict':
      return 'Changed on another device';
  }
}

export function EditorTopBar({
  status,
  count,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  device,
  onDevice,
  guest,
  onGuest,
  compact,
  liveUrl,
  onCopyLink,
  canDiscard,
  onDiscard,
  canPublish,
  onPublish,
}: {
  readonly status: SaveStatus;
  readonly count: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly device: PreviewDevice;
  readonly onDevice: (device: PreviewDevice) => void;
  readonly guest: boolean;
  readonly onGuest: (on: boolean) => void;
  readonly compact: boolean;
  readonly liveUrl: string | null;
  readonly onCopyLink: () => void;
  readonly canDiscard: boolean;
  readonly onDiscard: () => void;
  readonly canPublish: boolean;
  readonly onPublish: () => void;
}) {
  const warn = status === 'failed' || status === 'conflict';
  return (
    <header
      data-slot="editor-top-bar"
      className="flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-2 pt-safe sm:px-3"
    >
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        nativeButton={false}
        render={<Link to="/home" />}
      >
        <ArrowLeftIcon aria-hidden="true" />
        <span className="sr-only">Back to dashboard</span>
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="flex items-center gap-1.5 truncate font-heading text-base font-semibold">
          <RocketIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
          Your Smart App
        </h1>
        <p
          role="status"
          className={cn(
            'flex items-center gap-1 truncate text-xs',
            warn ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {status === 'offline' ? <CloudOffIcon aria-hidden="true" className="size-3" /> : null}
          {statusText(status, count)}
        </p>
      </div>
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2Icon aria-hidden="true" />
          <span className="sr-only">Undo</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          disabled={!canRedo}
          onClick={onRedo}
        >
          <Redo2Icon aria-hidden="true" />
          <span className="sr-only">Redo</span>
        </Button>
      </div>
      {compact ? null : (
        <SegmentedControl
          size="sm"
          aria-label="Preview size"
          value={device}
          onValueChange={onDevice}
          options={[
            { value: 'phone', label: 'Phone', icon: <SmartphoneIcon aria-hidden="true" /> },
            { value: 'laptop', label: 'Laptop', icon: <LaptopIcon aria-hidden="true" /> },
          ]}
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" className="size-11">
              <EllipsisIcon aria-hidden="true" />
              <span className="sr-only">More</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuItem onClick={() => onGuest(!guest)}>
            <EyeIcon aria-hidden="true" />
            {guest ? 'Show the part outlines' : 'Preview as a guest'}
          </DropdownMenuItem>
          {liveUrl ? (
            <DropdownMenuItem
              render={<a href={liveUrl} target="_blank" rel="noopener noreferrer" />}
            >
              View live
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onClick={onCopyLink}>Copy link</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" disabled={!canDiscard} onClick={onDiscard}>
            Discard draft
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {compact ? null : (
        <Button className="min-h-9 gap-1.5" disabled={!canPublish} onClick={onPublish}>
          <RocketIcon aria-hidden="true" className="size-4" />
          {count > 0 ? `Publish (${count})` : 'Publish'}
        </Button>
      )}
    </header>
  );
}
