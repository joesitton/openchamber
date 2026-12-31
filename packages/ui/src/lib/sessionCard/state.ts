import type { Session } from '@/lib/opencode/model';
import type { OverviewActivity, OverviewBlocking } from '@/lib/overview/overviewModel';
import { isWaitingOnYou } from '@/lib/sessionWorkMetadata';

type SessionCardLook = 'asks' | 'failed' | 'running' | 'waiting' | 'stopped';

type SessionCardSignals = {
  blocking: OverviewBlocking | null;
  activity: OverviewActivity | 'workflow' | null;
  unread: boolean;
};

export type SessionCardState = {
  look: SessionCardLook;
  request: OverviewBlocking | null;
  activity: SessionCardSignals['activity'];
  unread: boolean;
};

export const sessionCardStateOf = (session: Session, { blocking, activity, unread }: SessionCardSignals): SessionCardState => {
  const hasFailed = session.outcome === 'failed';
  const request = blocking ?? (!activity && !hasFailed && isWaitingOnYou(session) ? 'question' : null);
  const settled = hasFailed ? 'failed' : 'stopped';
  const working = activity === 'running' ? 'running' : 'waiting';
  return { look: request ? 'asks' : activity ? working : settled, request, activity, unread };
};
