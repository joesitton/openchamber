import React from 'react';
import { BuddyRequest } from '@/components/chat/buddies/BuddyRequest';
import { getProjectDisplayLabel } from '@/components/chat/composer/state/useDraftTarget';
import { FormCard } from '@/components/chat/FormCard';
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
import { SessionTabMark } from './SessionTabMark';
import { SessionTabPeekSkeleton } from './SessionTabPeekSkeleton';
import { pendingTabRequest, waitingPageTitle } from './sessionTabRequests';

type PeekRecords = Parameters<typeof lastExchange>[0];

function PeekStatus({ session, isActive }: { session: Session; isActive: boolean }) {
  const { t } = useI18n();
  const isWaiting = useGlobalBlockingRequestsStore((state) => pendingTabRequest(state.bySession, session.id) !== null);
  const isWorking = useSessionTurnActivity(session.id) !== null;
  const startedAt = useSessionActivityStartedAt(session.id);
  const now = useDurationTickerNow(isWorking && startedAt !== undefined);
  const isUnread = useSessionUnread(session.id);
  const projects = useProjectsStore((state) => state.projects);
  const projectId = projectIdOf(session);
  const project = projects.find((entry) => entry.id === projectId);

  const state = () => {
    if (isWaiting) return t('header.sessionTabs.group.waiting');
    if (isWorking) {
      return startedAt === undefined
        ? t('header.sessionTabs.group.working')
        : t('sessions.sidebar.session.status.activeFor', { duration: formatSessionActivityDuration(now - startedAt, t) });
    }
    if (session.outcome === 'failed') return t('sessions.sidebar.session.status.failed');
    return isUnread && !isActive ? t('header.sessionTabs.group.unread') : null;
  };
  const when = isWaiting || isWorking ? null : formatSessionCompactDateLabel(session.time.idle ?? session.time.updated);

  return (
    <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-muted-foreground">
      <SessionTabMark session={session} isActive={isActive} />
      <span dir="auto" className="min-w-0 truncate">{[state(), when, project ? getProjectDisplayLabel(project) : null].filter(Boolean).join(' · ')}</span>
    </p>
  );
}

function PeekContent({ sessionId, directory }: { sessionId: string; directory: string }) {
  const { records, isLoaded, hasFailed } = usePeekedSessionMessages(sessionId, directory);
  if (!isLoaded && !hasFailed) return <SessionTabPeekSkeleton />;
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
      {held.records ? <PeekMessages records={held.records} /> : <p role="status" className="mt-2.5 text-muted-foreground">{t('header.sessionTabs.peek.loadFailed')}</p>}
      <PeekRequest sessionId={sessionId} directory={directory} permission={permission} form={form} />
    </>
  );
}

function PeekMessages({ records }: { records: PeekRecords }) {
  const { t } = useI18n();
  const { asked, replied, failed } = React.useMemo(() => lastExchange(records), [records]);

  if (!asked && !replied) return <p className="mt-2.5 text-muted-foreground">{t('chat.timeline.empty.session')}</p>;
  return (
    <>
      {asked ? <p dir="auto" className="mt-2.5 rounded-lg bg-foreground/[0.06] px-2.5 py-1.5"><span className="line-clamp-2 [overflow-wrap:anywhere]">{asked}</span></p> : null}
      {replied ? <p dir="auto" className={cn('mt-2 line-clamp-4 [overflow-wrap:anywhere]', failed && 'text-[var(--status-error)]')}>{replied}</p> : null}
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

  if (permission) return <BuddyRequest key={permission.id} permission={permission} directory={directory} />;
  if (form) {
    return (
      <ScrollableOverlay outerClassName="mt-3 max-h-80" disableHorizontal>
        <FormCard key={form.id} form={form} keepDraft directory={directory} />
      </ScrollableOverlay>
    );
  }
  return pageTitle ? <p dir="auto" className="mt-3 rounded-lg bg-[var(--status-warning-background)] px-2.5 py-1.5 [overflow-wrap:anywhere]">{pageTitle}</p> : null;
}

export default function SessionTabPeekBody({ session, title, shortcut, isActive }: {
  session: Session;
  title: string;
  shortcut: string | undefined;
  isActive: boolean;
}): React.ReactNode {
  const directory = sessionReadDirectory(session.id, resolveGlobalSessionDirectory(session));
  return (
    <>
      <p className="flex items-start gap-2 typography-ui-label font-semibold">
        <span dir="auto" className="line-clamp-4 min-w-0 flex-1 [overflow-wrap:anywhere]">{title}</span>
        {shortcut ? <span className="shrink-0 whitespace-nowrap font-normal text-muted-foreground">{shortcut}</span> : null}
      </p>
      <PeekStatus session={session} isActive={isActive} />
      {directory ? <PeekContent sessionId={session.id} directory={directory} /> : null}
    </>
  );
}
