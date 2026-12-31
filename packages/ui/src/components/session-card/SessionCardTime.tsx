import React from 'react';
import { SessionActivityDuration } from '@/components/session/SessionActivityDuration';
import { formatSessionCompactDateLabel } from '@/components/session/sidebar/utils';
import { useMinuteTickerNow } from '@/hooks/useDurationTicker';
import type { Session } from '@/lib/opencode/model';
import type { SessionCardState } from '@/lib/sessionCard/state';
import { useSessionActivityStartedAt } from '@/sync/session-activity-timing';

const Since: React.FC<{ at: number }> = ({ at }) => {
  useMinuteTickerNow(true);
  return formatSessionCompactDateLabel(at);
};

export const SessionCardTime: React.FC<{ session: Session; look: SessionCardState['look'] }> = ({ session: { id, time }, look }) => {
  const hasStart = useSessionActivityStartedAt(id) !== undefined;
  if (look === 'running' && hasStart) return <SessionActivityDuration sessionId={id} running className="text-muted-foreground" />;
  const isOver = look === 'stopped' || look === 'failed';
  return <Since at={isOver ? time.idle ?? time.updated : time.updated} />;
};
