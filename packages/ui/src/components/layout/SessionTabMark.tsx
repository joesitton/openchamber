import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { PendingRequestIcon } from '@/components/session/PendingRequestIcon';
import { SessionActivityIndicator } from '@/components/session/SessionActivityIndicator';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { cn } from '@/lib/utils';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { useSessionTurnActivity } from '@/sync/global-session-status';
import { useSessionMarkedUnread, useSessionUnread } from '@/sync/session-unread';
import { useIsSessionAiRenamePending } from '@/sync/use-session-ai-rename';
import { pendingTabRequest } from './sessionTabRequests';

export function SessionTabMark({ session, isActive, className, fallback = null }: {
  session: Session;
  isActive: boolean;
  className?: string;
  fallback?: React.ReactNode;
}): React.ReactNode {
  const { t } = useI18n();
  const isAiRenaming = useIsSessionAiRenamePending(session.id, resolveGlobalSessionDirectory(session));
  const turnActivity = useSessionTurnActivity(session.id);
  const pendingRequest = useGlobalBlockingRequestsStore((state) => pendingTabRequest(state.bySession, session.id));
  const isUnread = useSessionUnread(session.id);
  const markedUnread = useSessionMarkedUnread(session.id);

  if (isAiRenaming) {
    return <Icon name="loader-4" className={cn('size-3 shrink-0 animate-spin text-primary', className)} aria-label={t('sessions.aiRename.generating')} />;
  }
  if (pendingRequest) {
    return (
      <span
        className={cn('inline-flex shrink-0 items-center text-status-warning', className)}
        aria-label={t(pendingRequest === 'permission'
          ? 'sessions.sidebar.session.status.permissionRequired'
          : 'sessions.sidebar.session.status.questionPending')}
      >
        <PendingRequestIcon kind={pendingRequest} />
      </span>
    );
  }
  const isFailed = session.outcome === 'failed';
  const showUnread = isUnread && (!isActive || markedUnread);
  if (!turnActivity && !isFailed && !showUnread) return fallback;
  return <SessionActivityIndicator state={turnActivity ?? (isFailed ? 'failed' : 'unread')} className={cn('shrink-0', className)} />;
}
