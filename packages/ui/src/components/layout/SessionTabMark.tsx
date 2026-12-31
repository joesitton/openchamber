import React from 'react';
import { PendingRequestIcon } from '@/components/session/PendingRequestIcon';
import { SessionActivityIndicator } from '@/components/session/SessionActivityIndicator';
import { StatusMark } from '@/components/session/StatusMark';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { cn } from '@/lib/utils';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { useSessionTurnActivity } from '@/sync/global-session-status';
import { useSessionMarkedUnread, useSessionUnread } from '@/sync/session-unread';
import { useIsSessionAiRenamePending } from '@/sync/use-session-ai-rename';
import { pendingTabRequest } from './sessionTabRequests';

export function SessionTabMark({ session, isActive, className }: {
  session: Session;
  isActive: boolean;
  className?: string;
}): React.ReactNode {
  const { t } = useI18n();
  const isAiRenaming = useIsSessionAiRenamePending(session.id, resolveGlobalSessionDirectory(session));
  const turnActivity = useSessionTurnActivity(session.id);
  const pendingRequest = useGlobalBlockingRequestsStore((state) => pendingTabRequest(state.bySession, session.id));
  const isUnread = useSessionUnread(session.id);
  const markedUnread = useSessionMarkedUnread(session.id);

  if (isAiRenaming) {
    return <StatusMark name="status-job" className={cn('text-muted-foreground', className)} aria-label={t('sessions.aiRename.generating')} />;
  }
  if (pendingRequest) {
    const label = t(pendingRequest === 'permission'
      ? 'sessions.sidebar.session.status.permissionRequired'
      : 'sessions.sidebar.session.status.questionPending');
    return (
      <span
        className={cn('inline-flex shrink-0 items-center text-status-warning', className)}
        aria-label={label}
        title={label}
      >
        <PendingRequestIcon kind={pendingRequest} />
      </span>
    );
  }
  const isFailed = session.outcome === 'failed';
  const showUnread = isUnread && (!isActive || markedUnread);
  if (!turnActivity && !isFailed && !showUnread) return null;
  return <SessionActivityIndicator state={turnActivity ?? (isFailed ? 'failed' : 'unread')} sessionId={session.id} className={className} />;
}
