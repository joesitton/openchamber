import React from 'react';
import { flushSync } from 'react-dom';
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
import { useWaitingTabIds } from './sessionTabRequests';

type TabState = 'waiting' | 'failed' | 'unread' | 'working' | 'quiet';

const TAB_STATES_IN_LIST_ORDER: readonly TabState[] = ['waiting', 'failed', 'unread', 'working', 'quiet'];

const STATE_LABELS = {
  waiting: { labelKey: 'header.sessionTabs.group.waiting', className: 'text-status-warning' },
  failed: { labelKey: 'sessions.sidebar.session.status.failed', className: 'text-status-error' },
  unread: { labelKey: 'header.sessionTabs.group.unread', className: 'text-status-success' },
  working: { labelKey: 'header.sessionTabs.group.working', className: 'text-status-info' },
  quiet: null,
} as const satisfies Record<TabState, { labelKey: I18nKey; className: string } | null>;

type SessionTabListProps = {
  sessions: readonly Session[];
  currentSessionId: string | null;
  onSelect: (session: Session) => void;
  onClose: (sessionId: string) => void;
};

function RowStatus({ session, state }: { session: Session; state: TabState }) {
  const { t } = useI18n();
  const isWorking = useSessionTurnActivity(session.id) !== null;
  const hasTimer = useHasSessionActivityDuration(session.id, true) && isWorking;
  const { idle, updated } = session.time;
  const label = STATE_LABELS[state];
  return (
    <span className="flex shrink-0 items-center justify-end gap-1.5 tabular-nums text-muted-foreground">
      {label ? <><span className={label.className}>{t(label.labelKey)}</span><span aria-hidden>·</span></> : null}
      {hasTimer
        ? <SessionActivityDuration sessionId={session.id} running />
        : <span>{formatSessionCompactDateLabel(isWorking ? updated : idle ?? updated)}</span>}
    </span>
  );
}

function SessionTabListPanel({ sessions, closed, currentSessionId, onSelect, onClose, onReopen }: SessionTabListProps & {
  closed: readonly Session[];
  onReopen: (session: Session) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = React.useState('');
  const [highlightedId, setHighlightedId] = React.useState(currentSessionId ?? '');
  const projects = useProjectsStore((state) => state.projects);
  const sessionIds = React.useMemo(() => sessions.map((session) => session.id), [sessions]);
  const waitingIds = useWaitingTabIds(sessionIds);
  const runningKey = useGlobalSessionStatusStore((state) => sessionIds.filter((id) => state.activeSessionIds.has(id)).join('\n'));
  const backgroundIds = useBackgroundWorkSessionIds(sessionIds);

  useMinuteTickerNow(true);
  const runningIds = new Set(runningKey.split('\n'));
  const stateOf = (session: Session): TabState => {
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
  const openRows = sessions
    .map((session) => ({ ...toRow(session), state: stateOf(session) }))
    .filter(matches)
    .sort((a, b) => TAB_STATES_IN_LIST_ORDER.indexOf(a.state) - TAB_STATES_IN_LIST_ORDER.indexOf(b.state));
  const closedRows = closed.map(toRow).filter(matches);

  const closeRow = (sessionId: string) => {
    const index = openRows.findIndex(({ session }) => session.id === sessionId);
    const neighbour = openRows[index + 1] ?? openRows[index - 1];
    // cmdk highlights the first row when the highlighted one unmounts, so the highlight has to leave it first.
    flushSync(() => setHighlightedId(neighbour?.session.id ?? ''));
    onClose(sessionId);
  };

  const renderRow = ({ session, title }: ReturnType<typeof toRow>, onPick: (session: Session) => void, openState?: TabState) => (
    <CommandItem
      key={session.id}
      value={session.id}
      onSelect={() => onPick(session)}
      aria-current={session.id === currentSessionId || undefined}
      className={cn(
        "group/tab-row [&_svg:not([class*='text-'])]:text-inherit",
        session.id === currentSessionId && 'bg-interactive-selection/60 text-interactive-selection-foreground hover:bg-interactive-selection data-[selected=true]:bg-interactive-selection',
      )}
    >
      <span className="relative inline-flex size-3.5 shrink-0 items-center justify-center">
        <SessionProjectIcon
          directory={resolveGlobalSessionDirectory(session)}
          projectID={session.projectID || null}
          className={cn(openState && 'group-hover/tab-row:opacity-0')}
        />
        {openState ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={t('header.sessionTabs.closeTab')}
            title={t('header.sessionTabs.closeTab')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => { event.stopPropagation(); closeRow(session.id); }}
            className="pointer-events-none group-hover/tab-row:pointer-events-auto absolute -inset-1 flex items-center justify-center rounded text-muted-foreground opacity-0 hover:text-foreground group-hover/tab-row:opacity-100"
          >
            <Icon name="close" className="size-3.5" />
          </button>
        ) : null}
      </span>
      <span dir="auto" className="oc-ui-start-align min-w-0 flex-1 truncate" title={title}>{title}</span>
      <RowStatus session={session} state={openState ?? 'quiet'} />
    </CommandItem>
  );

  return (
    <Command
      shouldFilter={false}
      value={highlightedId}
      onValueChange={setHighlightedId}
      className="[&_[data-slot=command-input-wrapper]]:m-1 [&_[data-slot=command-input-wrapper]]:mb-0 [&_[data-slot=command-input-wrapper]]:rounded-lg [&_[data-slot=command-input-wrapper]]:border [&_[data-slot=command-input-wrapper]]:px-2"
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
      <CommandList outerClassName="overlay-scrollbar-wrapper--no-gutter" className="max-h-[min(26rem,calc(100vh-8rem))] [&_[cmdk-group-items]]:flex [&_[cmdk-group-items]]:flex-col [&_[cmdk-group-items]]:gap-0.5">
        <CommandEmpty>{t('header.sessionTabs.noMatch')}</CommandEmpty>
        {openRows.length > 0 ? (
          <CommandGroup>{openRows.map((row) => renderRow(row, onSelect, row.state))}</CommandGroup>
        ) : null}
        {closedRows.length > 0 ? (
          <CommandGroup heading={<span className="typography-meta">{t('header.sessionTabs.group.closed')}</span>}>
            {closedRows.map((row) => renderRow(row, onReopen))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </Command>
  );
}

export function SessionTabList({ sessions, currentSessionId, onSelect, onClose }: SessionTabListProps): React.ReactNode {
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
      <DropdownMenuContent align="start" data-holds-typing={open || undefined} className="w-104 max-w-[calc(100vw-2rem)] p-0">
        <SessionTabListPanel
          onClose={onClose}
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
