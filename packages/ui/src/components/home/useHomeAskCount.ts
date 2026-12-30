import React from 'react';
import { useSessionSignals } from '@/components/overview/useSessionSignals';
import { useMinuteTickerNow } from '@/hooks/useDurationTicker';
import { buildHomeSections } from '@/lib/home/homeSections';
import { isListedConversation } from '@/lib/overview/overviewModel';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useWithoutPendingRemovals } from '@/sync/session-optimistic-edits';

export function useHomeAskCount(): number {
  const sessions = useWithoutPendingRemovals(useGlobalSessionsStore((state) => state.activeSessions));
  const now = useMinuteTickerNow(true);
  const { activityByRoot, asks } = useSessionSignals();
  return React.useMemo(() => buildHomeSections(sessions.filter(isListedConversation).map((session) => {
    const ask = asks.get(session.id);
    return {
      session,
      activity: activityByRoot.get(session.id) ?? null,
      blocking: ask ? (ask.kind === 'permission' ? 'permission' as const : 'question' as const) : null,
      prs: [],
      prsPending: false,
      issues: [],
      worktreeDirty: null,
    };
  }), now).needsYou.length, [activityByRoot, asks, now, sessions]);
}
