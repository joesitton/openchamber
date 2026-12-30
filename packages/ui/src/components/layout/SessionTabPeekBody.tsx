import React from 'react';
import { BuddyRequest } from '@/components/chat/buddies/BuddyRequest';
import { getProjectDisplayLabel } from '@/components/chat/composer/state/useDraftTarget';
import { FormCard } from '@/components/chat/FormCard';
import { QuestionMark, TaskLine } from '@/components/home/HomeCardParts';
import { formatSessionActivityDuration } from '@/components/session/sessionActivityDurationFormat';
import { formatSessionCompactDateLabel } from '@/components/session/sidebar/utils';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useDurationTickerNow } from '@/hooks/useDurationTicker';
import { usePeekedSessionMessages } from '@/hooks/usePeekedSessionMessages';
import { useI18n } from '@/lib/i18n';
import { lastExchange } from '@/lib/messages/lastExchange';
import type { FormRequest, PermissionRequest, Session } from '@/lib/opencode/model';
import { projectIdOf } from '@/lib/sessionTabView';
import { cn } from '@/lib/utils';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { useSessionTurnActivity } from '@/sync/global-session-status';
import { useSessionActivityStartedAt } from '@/sync/session-activity-timing';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { useSessionUnread } from '@/sync/session-unread';
import { useScopedBlockingForms, useScopedBlockingPermissions } from '@/sync/sync-context';
import { SessionProjectIcon } from './SessionProjectIcon';
import { SessionTabMark } from './SessionTabMark';
import { SessionTabPeekSkeleton } from './SessionTabPeekSkeleton';
import { pendingTabRequest, waitingPageTitle } from './sessionTabRequests';
import '@/styles/home-card-parts.css';

type PeekRecords = Parameters<typeof lastExchange>[0];

function PeekHeader({ session, title, shortcut }: { session: Session; title: string; shortcut: string | undefined }) {
  const projects = useProjectsStore((state) => state.projects);
  const projectId = projectIdOf(session);
  const project = projects.find((entry) => entry.id === projectId);
  return (
    <div className="home-card-head">
      <SessionProjectIcon directory={resolveGlobalSessionDirectory(session)} projectID={session.projectID || null} className="size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p dir="auto" data-peek="title" className="line-clamp-4 typography-ui-label font-medium [overflow-wrap:anywhere]">{title}</p>
        {project ? <p data-peek="project" className="truncate typography-micro text-muted-foreground"><bdi>{getProjectDisplayLabel(project)}</bdi></p> : null}
      </div>
      {shortcut ? <span data-peek="shortcut" className="shrink-0 whitespace-nowrap typography-micro text-muted-foreground">{shortcut}</span> : null}
    </div>
  );
}

type PeekLook = 'asks' | 'running' | 'failed' | 'quiet';

function usePeekLook(session: Session): PeekLook {
  const isWaiting = useGlobalBlockingRequestsStore((state) => pendingTabRequest(state.bySession, session.id) !== null);
  const isWorking = useSessionTurnActivity(session.id) !== null;
  if (isWaiting) return 'asks';
  if (isWorking) return 'running';
  return session.outcome === 'failed' ? 'failed' : 'quiet';
}

function PeekFooter({ session, look, isActive }: { session: Session; look: PeekLook; isActive: boolean }) {
  const { t } = useI18n();
  const isWorking = useSessionTurnActivity(session.id) !== null;
  const startedAt = useSessionActivityStartedAt(session.id);
  const now = useDurationTickerNow(isWorking && startedAt !== undefined);
  const isUnread = useSessionUnread(session.id);

  const state = () => {
    if (look === 'asks') return t('header.sessionTabs.group.waiting');
    if (look === 'running') return t('header.sessionTabs.group.working');
    if (look === 'failed') return t('sessions.sidebar.session.status.failed');
    return t(isUnread && !isActive ? 'header.sessionTabs.group.unread' : 'header.sessionTabs.group.quiet');
  };
  const workedFor = isWorking && startedAt !== undefined ? formatSessionActivityDuration(now - startedAt, t) : null;
  const time = isWorking ? workedFor : formatSessionCompactDateLabel(session.time.idle ?? session.time.updated);

  return (
    <div className="home-card-foot typography-micro" data-home-look={look}>
      <p className="flex min-w-0 items-center gap-1.5">
        <SessionTabMark session={session} isActive={isActive} />
        <span className="home-card-state min-w-0 truncate">{state()}{time ? <> <span data-peek="time">{time}</span></> : null}</span>
      </p>
    </div>
  );
}

function PeekContent({ sessionId, directory }: { sessionId: string; directory: string }) {
  const { records, isLoaded, hasFailed } = usePeekedSessionMessages(sessionId, directory);
  if (!isLoaded && !hasFailed) return <div className="home-card-body"><SessionTabPeekSkeleton /></div>;
  return <PeekConversation sessionId={sessionId} directory={directory} records={isLoaded ? records : null} />;
}

function PeekConversation({ sessionId, directory, records }: { sessionId: string; directory: string; records: PeekRecords | null }) {
  const { t } = useI18n();
  const [permission] = useScopedBlockingPermissions(sessionId, directory);
  const [form] = useScopedBlockingForms(sessionId, directory);
  const requestId = permission?.id ?? form?.id ?? null;
  const [held, setHeld] = React.useState({ requestId, records });
  if (held.requestId !== requestId || (requestId === null && held.records !== records)) setHeld({ requestId, records });
  return (
    <>
      <div className="home-card-body typography-ui-label">
        {held.records ? <PeekMessages records={held.records} /> : <p role="status" className="text-muted-foreground">{t('header.sessionTabs.peek.loadFailed')}</p>}
      </div>
      <PeekRequest sessionId={sessionId} directory={directory} permission={permission} form={form} />
    </>
  );
}

function PeekMessages({ records }: { records: PeekRecords }) {
  const { t } = useI18n();
  const { asked, replied, failed } = React.useMemo(() => lastExchange(records), [records]);

  if (!asked && !replied) return <p className="text-muted-foreground">{t('chat.timeline.empty.session')}</p>;
  return (
    <>
      {asked ? <TaskLine task={{ kind: 'asked', text: asked }} /> : null}
      {replied ? <p dir="auto" className={cn('line-clamp-4 [overflow-wrap:anywhere]', failed && 'text-[var(--status-error)]')}>{replied}</p> : null}
    </>
  );
}

function PeekRequest({ sessionId, directory, permission, form }: {
  sessionId: string;
  directory: string;
  permission: PermissionRequest | undefined;
  form: FormRequest | undefined;
}) {
  const pageTitle = useGlobalBlockingRequestsStore((state) => waitingPageTitle(state.bySession, sessionId));

  if (permission) return <div className="home-question" data-peek-request="permission"><BuddyRequest key={permission.id} permission={permission} directory={directory} /></div>;
  if (form) {
    return (
      <div className="home-question" data-peek-request="form">
        <ScrollableOverlay outerClassName="max-h-80" className="pt-1" disableHorizontal>
          <FormCard key={form.id} form={form} keepDraft directory={directory} />
        </ScrollableOverlay>
      </div>
    );
  }
  if (!pageTitle) return null;
  return (
    <div className="home-question typography-ui-label">
      <p className="flex gap-2"><QuestionMark /><span dir="auto" className="min-w-0 oc-ui-start-align [overflow-wrap:anywhere]">{pageTitle}</span></p>
    </div>
  );
}

export default function SessionTabPeekBody({ session, title, shortcut, isActive }: {
  session: Session;
  title: string;
  shortcut: string | undefined;
  isActive: boolean;
}): React.ReactNode {
  const directory = sessionReadDirectory(session.id, resolveGlobalSessionDirectory(session));
  const look = usePeekLook(session);
  return (
    <div className="session-peek" data-home-look={look}>
      <PeekHeader session={session} title={title} shortcut={shortcut} />
      {directory ? (
        <>
          <div aria-hidden className="home-steps" />
          <PeekContent sessionId={session.id} directory={directory} />
        </>
      ) : null}
      <PeekFooter session={session} look={look} isActive={isActive} />
    </div>
  );
}
