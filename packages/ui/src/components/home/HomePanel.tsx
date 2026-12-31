import React from 'react';
import { formatDuration } from '@/components/chat/message/parts/toolRow/formatDuration';
import { SessionProjectIcon } from '@/components/layout/SessionProjectIcon';
import { StatusMark } from '@/components/session/StatusMark';
import { SessionCardTime } from '@/components/session-card/SessionCardTime';
import { asSentence } from '@/components/session-card/useSessionCard';
import { Button } from '@/components/ui/button';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import type { HomeActivityItem, HomeEventKind } from '@/lib/home/homeActivity';
import type { HomeEntry } from '@/lib/home/homeSections';
import { useI18n, type I18nKey } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import type { SessionWords } from '@/lib/sessionCard/words';
import { formatTimeForPreference } from '@/lib/timeFormat';
import { cn } from '@/lib/utils';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { HomeRecentMenu } from './HomeRecentMenu';

const EVENT = {
  you: { label: 'home.activity.you', color: 'var(--status-info)' },
  agent: { label: 'home.activity.agent', color: 'var(--status-info)' },
  asked: { label: 'home.activity.asked', color: 'var(--status-warning)' },
  committed: { label: 'home.activity.committed', color: 'var(--status-success)' },
  finished: { label: 'home.activity.finished', color: 'var(--status-success)' },
  failed: { label: 'home.card.failed', color: 'var(--status-error)' },
  asks: { label: 'overview.section.waiting', color: 'var(--status-warning)' },
} satisfies Record<HomeEventKind, { label: I18nKey; color: string }>;

const EventRow: React.FC<{ item: HomeActivityItem; opened: boolean; onOpen: (session: Session) => void }> = ({ item: { entry: { session }, kind, at, text, took }, opened, onOpen }) => {
  const { t } = useI18n();
  const timeFormat = useUIStore((state) => state.timeFormatPreference);
  const { label, color } = EVENT[kind];
  return (
    <button
      type="button"
      data-home-item="list"
      data-home-id={session.id}
      data-home-event={kind}
      aria-current={opened || undefined}
      onClick={() => onOpen(session)}
      className="home-event oc-control-focus app-region-no-drag"
    >
      <span aria-hidden="true" className="home-event-dot" style={{ backgroundColor: color }} />
      <span className="flex items-baseline justify-between gap-2 typography-micro text-muted-foreground">
        <span className={cn('truncate', kind === 'asks' && 'font-medium text-status-warning')}>
          {t(label, took === undefined ? undefined : { time: formatDuration(at - took, at) })}
        </span>
        <time className="shrink-0 tabular-nums">{formatTimeForPreference(at, timeFormat)}</time>
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <SessionProjectIcon directory={resolveGlobalSessionDirectory(session) ?? session.directory} projectID={session.projectID} className="size-3.5 shrink-0" />
        <span dir="auto" className="truncate oc-ui-start-align typography-ui-label font-medium text-foreground">{session.title || t('sessions.sidebar.session.untitled')}</span>
      </span>
      {text ? <span dir="auto" className="line-clamp-2 oc-ui-start-align typography-micro text-muted-foreground [overflow-wrap:anywhere]">{text}</span> : null}
    </button>
  );
};

const SessionRow: React.FC<{ entry: HomeEntry; place: string; said: string; opened: boolean; onOpen: (session: Session) => void }> = ({ entry: { session, state: { look, unread }, pull }, place, said, opened, onOpen }) => {
  const { t, locale } = useI18n();
  const blockedKey = pull?.mark === 'conflict' ? 'overview.reason.conflict' : pull?.mark === 'failed' ? 'overview.reason.checks' : null;
  return (
    <button
      type="button"
      data-home-item="list"
      data-home-id={session.id}
      aria-current={opened || undefined}
      onClick={() => onOpen(session)}
      className="home-recent oc-control-focus app-region-no-drag"
    >
      <span className="flex min-w-0 items-center gap-2">
        <SessionProjectIcon directory={resolveGlobalSessionDirectory(session) ?? session.directory} projectID={session.projectID} className="size-3.5 shrink-0" />
        <span dir="auto" className="min-w-0 flex-1 truncate oc-ui-start-align typography-ui-label font-medium text-foreground">
          {session.title || t('sessions.sidebar.session.untitled')}
        </span>
        {unread ? <StatusMark name="status-unread" aria-label={t('overview.reason.finished')} className="text-status-success" /> : null}
        <span className="shrink-0 typography-micro tabular-nums text-muted-foreground"><SessionCardTime session={session} look={look} /></span>
      </span>
      <span dir="auto" className="line-clamp-2 ps-[1.375rem] oc-ui-start-align typography-micro text-muted-foreground [overflow-wrap:anywhere]">
        {said || <bdi>{place}</bdi>}
        {blockedKey ? <>{' · '}<span className="text-status-error">{asSentence(t(blockedKey), locale)}</span></> : null}
      </span>
    </button>
  );
};

type PanelTab = 'activity' | 'recent';
const TABS = [{ id: 'activity', label: 'home.activity.label' }, { id: 'recent', label: 'home.section.recent' }] as const satisfies readonly { id: PanelTab; label: I18nKey }[];

export const HomePanel: React.FC<{
  activity: readonly HomeActivityItem[];
  recent: readonly HomeEntry[];
  openedId: string | null;
  words: ReadonlyMap<string, SessionWords>;
  placeOf: (session: Session) => string;
  onOpen: (session: Session) => void;
}> = ({ activity, recent, openedId, words, placeOf, onOpen }) => {
  const { t } = useI18n();
  const [tab, setTab] = React.useState<PanelTab>('activity');
  const markedId = activity.find(({ entry }) => entry.session.id === openedId)?.id;
  const isEmpty = (tab === 'activity' ? activity : recent).length === 0;
  return (
    <aside className="home-panel">
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 pb-1 pt-2">
        <div role="group" aria-label={t('home.activity.label')} className="flex gap-1">
          {TABS.map(({ id, label }) => (
            <Button key={id} size="sm" variant="chip" aria-pressed={tab === id} className="app-region-no-drag" onClick={() => setTab(id)}>{t(label)}</Button>
          ))}
        </div>
        {tab === 'recent' ? <HomeRecentMenu /> : null}
      </div>
      <ScrollableOverlay key={tab} outerClassName="min-h-0 flex-1" className="flex flex-col px-2 pb-4" disableHorizontal useScrollShadow>
        {isEmpty ? <p className="px-2.5 pt-2 typography-ui-label text-muted-foreground">{t(tab === 'activity' ? 'home.activity.empty' : 'home.recent.empty')}</p> : null}
        {tab === 'activity'
          ? activity.map((item) => <EventRow key={`${item.entry.session.id}:${item.id}`} item={item} opened={item.id === markedId} onOpen={onOpen} />)
          : recent.map((entry) => (
            <SessionRow key={entry.session.id} entry={entry} place={placeOf(entry.session)} said={words.get(entry.session.id)?.said ?? ''} opened={openedId === entry.session.id} onOpen={onOpen} />
          ))}
      </ScrollableOverlay>
    </aside>
  );
};
