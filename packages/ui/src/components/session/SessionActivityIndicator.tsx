import React from 'react';
import type { IconName } from '@/components/icon/icons';
import { StatusMark } from '@/components/session/StatusMark';
import { useI18n } from '@/lib/i18n';
import { RowMarkTooltip } from '@/components/session/sidebar/sessions/RowMarkTooltip';
import { cn } from '@/lib/utils';

type SessionActivityIndicatorState = 'running' | 'workflow' | 'subagent' | 'shell' | 'image' | 'video' | 'pullRequest' | 'extensionWait' | 'failed' | 'unread';

const SESSION_ACTIVITY_LOOK = {
  running: { icon: 'status-working', colorClass: 'text-status-info', labelKey: 'sessions.sidebar.session.status.active' },
  workflow: { icon: 'status-workflow', colorClass: 'text-status-info', labelKey: 'sessions.sidebar.session.status.workflowRunning' },
  subagent: { icon: 'status-agent', colorClass: 'text-status-info', labelKey: 'sessions.sidebar.session.status.backgroundSubagent' },
  shell: { icon: 'status-command', colorClass: 'text-status-info', labelKey: 'sessions.sidebar.session.status.backgroundCommand' },
  image: { icon: 'status-image', colorClass: 'text-status-info', labelKey: 'sessions.sidebar.session.status.backgroundImage' },
  video: { icon: 'status-video', colorClass: 'text-status-info', labelKey: 'chat.video.generating' },
  pullRequest: { icon: 'git-pull-request', colorClass: 'text-status-info', labelKey: 'sessions.sidebar.session.status.waitingOnPullRequest' },
  extensionWait: { icon: 'status-extension', colorClass: 'text-status-info', labelKey: 'sessions.sidebar.session.status.waitingOnExtension' },
  failed: { icon: 'status-failed', colorClass: 'text-status-error', labelKey: 'sessions.sidebar.session.status.failed' },
  unread: { icon: 'status-unread', colorClass: 'text-status-success', labelKey: 'sessions.sidebar.session.status.unread' },
} as const satisfies Record<SessionActivityIndicatorState, { icon: IconName; colorClass: string; labelKey: string }>;

export const SessionActivityIndicator: React.FC<{
  state: SessionActivityIndicatorState;
  sessionId: string | null;
  className?: string;
  tooltip?: boolean;
}> = ({ state, sessionId, className, tooltip = false }) => {
  const { t } = useI18n();
  const look = SESSION_ACTIVITY_LOOK[state];
  const label = t(look.labelKey);

  const mark = (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      aria-label={label}
      title={tooltip ? undefined : label}
      data-session-activity-indicator={state}
    >
      <StatusMark name={look.icon} sessionId={sessionId} className={look.colorClass} />
    </span>
  );
  return tooltip ? <RowMarkTooltip label={label}>{mark}</RowMarkTooltip> : mark;
};
