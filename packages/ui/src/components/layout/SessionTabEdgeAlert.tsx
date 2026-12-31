import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { PendingRequestIcon } from '@/components/session/PendingRequestIcon';
import { HoverTooltip } from '@/components/ui/row-tooltip';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { cn } from '@/lib/utils';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { pendingTabRequest } from './sessionTabRequests';

export function SessionTabEdgeAlert({ side, sessions, onOpen }: {
  side: 'start' | 'end';
  sessions: readonly Session[];
  onOpen: (session: Session) => void;
}): React.ReactNode {
  const { t } = useI18n();
  const nearest = sessions.at(side === 'start' ? -1 : 0);
  const kind = useGlobalBlockingRequestsStore((state) => (nearest ? pendingTabRequest(state.bySession, nearest.id) : null));
  if (!nearest || !kind) return null;
  const titles = sessions.map((session) => session.title?.trim() || t('sessions.sidebar.session.untitled')).join(', ');
  const label = t('header.sessionTabs.hiddenWaiting', { titles });

  return (
    <HoverTooltip label={<span className="line-clamp-4 wrap-anywhere">{label}</span>} side="bottom" className="max-w-xs text-wrap">
      <button
        type="button"
        aria-label={label}
        onClick={() => onOpen(nearest)}
        data-session-tab-alert={side}
        className={cn(
          'app-region-no-drag oc-control-focus absolute inset-y-0 z-10 my-auto inline-flex h-6 items-center gap-1 rounded-md bg-[var(--status-warning-background)] px-1.5 typography-meta font-medium tabular-nums text-foreground oc-control-press oc-press-ease',
          side === 'start' ? 'start-0' : 'end-0',
        )}
      >
        {side === 'start' ? <Icon name="arrow-left-s" className="size-3.5" /> : null}
        <span className="inline-flex text-status-warning"><PendingRequestIcon kind={kind} /></span>
        {sessions.length}
        {side === 'end' ? <Icon name="arrow-right-s" className="size-3.5" /> : null}
      </button>
    </HoverTooltip>
  );
}
