import React from 'react';
import { SessionActivityDuration } from '@/components/session/SessionActivityDuration';
import { formatSessionCompactDateLabel } from '@/components/session/sidebar/utils';
import { useMinuteTickerNow } from '@/hooks/useDurationTicker';
import type { Session } from '@/lib/opencode/model';
import { useSessionActivityStartedAt } from '@/sync/session-activity-timing';

const LastTouched: React.FC<{ session: Session }> = ({ session }) => {
  useMinuteTickerNow(true);
  return formatSessionCompactDateLabel(session.time.updated);
};

/** How long the turn has run, on the app's shared clock, or when the session was last touched. */
export const HomeSessionTime: React.FC<{ session: Session; running: boolean }> = ({ session, running }) => {
  const hasStart = useSessionActivityStartedAt(session.id) !== undefined;
  return running && hasStart
    ? <SessionActivityDuration sessionId={session.id} running className="text-muted-foreground" />
    : <LastTouched session={session} />;
};
