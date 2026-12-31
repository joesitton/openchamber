import React from 'react';
import type { IconName } from '@/components/icon/icons';
import { StatusMark } from '@/components/session/StatusMark';
import { useI18n } from '@/lib/i18n';
import { LANE_STATUS_LABEL_KEYS, type LaneStatus } from '@/lib/multirun/laneStatus';

const STATUS_ICON = {
  permission: { name: 'status-permission', className: 'text-status-warning' },
  question: { name: 'status-question', className: 'text-status-warning' },
  working: { name: 'status-working', className: 'text-status-info' },
  failed: { name: 'status-failed', className: 'text-[var(--status-error)]' },
  stopped: { name: 'status-stopped', className: 'text-muted-foreground' },
  notStarted: { name: 'status-queued', className: 'text-muted-foreground' },
  noReply: { name: 'alert', className: 'text-[var(--status-warning)]' },
  finished: { name: 'checkbox-circle', className: 'text-muted-foreground' },
} satisfies Record<LaneStatus, { name: IconName; className: string }>;

export function LaneStatusIcon({ status, sessionId = null }: {
  status: LaneStatus;
  sessionId?: string | null;
}): React.ReactNode {
  const { t } = useI18n();
  const icon = STATUS_ICON[status];
  const label = t(LANE_STATUS_LABEL_KEYS[status]);
  return (
    <span className="inline-flex shrink-0" title={label}>
      <StatusMark name={icon.name} sessionId={sessionId} className={icon.className} aria-label={label} />
    </span>
  );
}
