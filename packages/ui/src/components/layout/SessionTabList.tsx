import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { HoverTooltip } from '@/components/ui/row-tooltip';
import { getProjectDisplayLabel } from '@/components/chat/composer/state/useDraftTarget';
import { SessionActivityDuration } from '@/components/session/SessionActivityDuration';
import { formatSessionCompactDateLabel } from '@/components/session/sidebar/utils';
import { useMinuteTickerNow } from '@/hooks/useDurationTicker';
import { useI18n, type I18nKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Session } from '@/lib/opencode/model';
import { matchesRankQuery } from '@/lib/search/fuzzySearch';
import { reopenClosedSessionTab } from '@/lib/sessionTabs';
import { projectIdOf, useClosedSessionTabs } from '@/lib/sessionTabView';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useBackgroundWorkSessionIds, useGlobalSessionStatusStore, useSessionTurnActivity } from '@/sync/global-session-status';
import { useHasSessionActivityDuration } from '@/sync/session-activity-timing';
import { isSessionMarkedUnread, isSessionUnread } from '@/sync/session-unread';
import { SessionProjectIcon } from './SessionProjectIcon';
import { SessionTabMark } from './SessionTabMark';
import { useWaitingTabIds } from './sessionTabRequests';

const GROUPS = [
  { id: 'waiting', labelKey: 'header.sessionTabs.group.waiting' },
  { id: 'failed', labelKey: 'sessions.sidebar.session.status.failed' },
  { id: 'unread', labelKey: 'header.sessionTabs.group.unread' },
  { id: 'working', labelKey: 'header.sessionTabs.group.working' },
  { id: 'quiet', labelKey: 'header.sessionTabs.group.quiet' },
] as const satisfies ReadonlyArray<{ id: string; labelKey: I18nKey }>;

type SessionTabListProps = {
  sessions: readonly Session[];
  currentSessionId: string | null;
  onSelect: (session: Session) => void;
};

function RowStatus({ session, isActive }: { session: Session; isActive: boolean }) {
  const isWorking = useSessionTurnActivity(session.id) !== null;
  const hasTimer = useHasSessionActivityDuration(session.id, true) && isWorking;
  const { idle, updated } = session.time;
  return (
    <span className="flex min-w-18 shrink-0 items-center justify-end gap-1.5 tabular-nums text-muted-foreground">
      <SessionTabMark session={session} isActive={isActive} />
      {hasTimer
        ? <SessionActivityDuration sessionId={session.id} running />
        : <span>{formatSessionCompactDateLabel(isWorking ? updated : idle ?? updated)}</span>}
    </span>
  );
}

function SessionTabListPanel({ sessions, closed, currentSessionId, onSelect, onReopen }: SessionTabListProps & {
  closed: readonly Session[];
  onReopen: (session: Session) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = React.useState('');
  const projects = useProjectsStore((state) => state.projects);
  const sessionIds = React.useMemo(() => sessions.map((session) => session.id), [sessions]);
  const waitingIds = useWaitingTabIds(sessionIds);
  const runningKey = useGlobalSessionStatusStore((state) => sessionIds.filter((id) => state.activeSessionIds.has(id)).join('\n'));
  const backgroundIds = useBackgroundWorkSessionIds(sessionIds);

  useMinuteTickerNow(true);
  const runningIds = new Set(runningKey.split('\n'));
  const groupOf = (session: Session): (typeof GROUPS)[number]['id'] => {
    if (waitingIds.includes(session.id)) return 'waiting';
    if (runningIds.has(session.id) || backgroundIds.has(session.id)) return 'working';
    if (session.outcome === 'failed') return 'failed';
    const isUnread = isSessionUnread(session) && (session.id !== currentSessionId || isSessionMarkedUnread(session));
    return isUnread ? 'unread' : 'quiet';
  };

  const toRow = (session: Session) => {
    const projectId = projectIdOf(session);
    const project = projects.find((entry) => entry.id === projectId);
    return {
      session,
      title: session.title?.trim() || t('sessions.sidebar.session.untitled'),
      projectLabel: project ? getProjectDisplayLabel(project) : null,
    };
  };
  const matches = ({ title, projectLabel }: ReturnType<typeof toRow>) => matchesRankQuery([title, projectLabel], query);
  const openRows = sessions.map(toRow).filter(matches);
  const closedRows = closed.map(toRow).filter(matches);

  const renderRow = ({ session, title, projectLabel }: ReturnType<typeof toRow>, onPick: (session: Session) => void) => (
    <CommandItem
      key={session.id}
      value={session.id}
      onSelect={() => onPick(session)}
      aria-current={session.id === currentSessionId || undefined}
      className={cn(
        "[&_svg:not([class*='text-'])]:text-inherit",
        session.id === currentSessionId && 'bg-interactive-selection/60 text-interactive-selection-foreground hover:bg-interactive-selection data-[selected=true]:bg-interactive-selection',
      )}
    >
      <span className="inline-flex size-3.5 shrink-0 items-center justify-center">
        <SessionProjectIcon directory={resolveGlobalSessionDirectory(session)} projectID={session.projectID || null} />
      </span>
      <span dir="auto" className="oc-ui-start-align min-w-0 flex-1 truncate" title={title}>{title}</span>
      {projectLabel ? <span dir="auto" className="max-w-36 shrink-0 truncate text-muted-foreground">{projectLabel}</span> : null}
      <RowStatus session={session} isActive={session.id === currentSessionId} />
    </CommandItem>
  );

  return (
    <Command
      shouldFilter={false}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') event.stopPropagation();
      }}
    >
      <CommandInput
        autoFocus
        value={query}
        onValueChange={setQuery}
        placeholder={t('header.sessionTabs.search')}
        aria-label={t('header.sessionTabs.search')}
      />
      <CommandList outerClassName="overlay-scrollbar-wrapper--no-gutter" className="max-h-[min(26rem,calc(100vh-8rem))]">
        <CommandEmpty>{t('header.sessionTabs.noMatch')}</CommandEmpty>
        {GROUPS.map((group) => {
          const rows = openRows.filter((row) => groupOf(row.session) === group.id);
          return rows.length > 0 ? (
            <CommandGroup key={group.id} heading={<span className="typography-meta">{t(group.labelKey)}</span>}>
              {rows.map((row) => renderRow(row, onSelect))}
            </CommandGroup>
          ) : null;
        })}
        {closedRows.length > 0 ? (
          <CommandGroup heading={<span className="flex items-center gap-2 typography-meta"><Icon name="arrow-go-back" className="size-3.5" />{t('header.sessionTabs.group.closed')}</span>}>
            {closedRows.map((row) => renderRow(row, onReopen))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </Command>
  );
}

export function SessionTabList({ sessions, currentSessionId, onSelect }: SessionTabListProps): React.ReactNode {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const closed = useClosedSessionTabs();
  if (sessions.length === 0 && closed.length === 0) return null;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} disableGlobalShortcuts>
      <HoverTooltip label={t('header.sessionTabs.all')} side="bottom">
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t('header.sessionTabs.all')}
            className="app-region-no-drag oc-control-focus me-1 inline-flex h-6 min-w-11 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 typography-meta tabular-nums text-muted-foreground oc-control-press oc-press-fade hover:bg-interactive-hover/60 hover:text-foreground data-[popup-open]:bg-interactive-hover/60 data-[popup-open]:text-foreground"
          >
            <Icon name="file-copy" className="size-3.5" />
            {sessions.length}
          </button>
        </DropdownMenuTrigger>
      </HoverTooltip>
      <DropdownMenuContent align="start" className="w-120 max-w-[calc(100vw-2rem)] p-0">
        <SessionTabListPanel
          sessions={sessions}
          closed={closed}
          currentSessionId={currentSessionId}
          onSelect={(session) => {
            setOpen(false);
            onSelect(session);
          }}
          onReopen={(session) => {
            setOpen(false);
            reopenClosedSessionTab(session.id);
          }}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
