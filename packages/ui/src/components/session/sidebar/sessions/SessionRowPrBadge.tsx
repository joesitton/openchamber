import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useOpenTrackerItem } from '@/components/sourceBoard/openTrackerItem';
import { refTintStyle } from '@/lib/source-control/prVisualState';
import { cn } from '@/lib/utils';
import { SIDEBAR_REF_TOOLTIP_CLOSE_DELAY_MS, SidebarRefLinks } from './SidebarRefLinks';
import { handleRowActionMouseDown, handleRowActionPointerDown } from './sessionRowActionEvents';
import type { SessionRefLine } from './useSessionRefLines';

type SessionRowPrBadgeProps = {
  primaryRef: SessionRefLine;
  refLines: readonly SessionRefLine[];
  isOneLineTimelineRow: boolean;
  trackerDirectory: string | null;
};

export const SessionRowRefLabel: React.FC<{ primaryRef: SessionRefLine; count: number }> = ({ primaryRef, count }) => (
  <span className="inline-flex items-center gap-1 tabular-nums">
    {primaryRef.label}
    {count > 1 ? <span data-ref-more="">+{count - 1}</span> : null}
  </span>
);

export function SessionRowPrBadge({
  primaryRef,
  refLines,
  isOneLineTimelineRow,
  trackerDirectory,
}: SessionRowPrBadgeProps): React.ReactNode {
  const openTrackerItem = useOpenTrackerItem();
  return (
    <Tooltip>
      <TooltipTrigger asChild closeDelay={SIDEBAR_REF_TOOLTIP_CLOSE_DELAY_MS}>
        <button
          type="button"
          className="inline-flex flex-shrink-0 items-center rounded typography-micro text-muted-foreground enabled:hover:text-foreground oc-control-focus outline-none disabled:cursor-default"
          disabled={!primaryRef.url}
          aria-label={refLines.map((line) => line.text).join(', ')}
          onPointerDown={handleRowActionPointerDown}
          onMouseDown={handleRowActionMouseDown}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (event.target instanceof Element && event.target.closest('[data-ref-more]')) return;
            if (primaryRef.url) openTrackerItem(primaryRef.url, trackerDirectory, event);
          }}
          onKeyDown={(event) => event.stopPropagation()}
        >
          {isOneLineTimelineRow
            ? <Icon name={primaryRef.icon} className={cn('h-3 w-3', primaryRef.color && 'oc-ref-tint')} style={primaryRef.color ? refTintStyle(primaryRef.color) : undefined} />
            : <SessionRowRefLabel primaryRef={primaryRef} count={refLines.length} />}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={8} className="max-w-xs">
        <SidebarRefLinks items={refLines} directory={trackerDirectory} />
      </TooltipContent>
    </Tooltip>
  );
}
