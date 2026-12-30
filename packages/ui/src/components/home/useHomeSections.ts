import React from 'react';
import { useSessionSignals } from '@/components/overview/useSessionSignals';
import { useMinuteTickerNow } from '@/hooks/useDurationTicker';
import { buildHomeSections, inHeldOrder, isHomeFollowed, pickHomeCards } from '@/lib/home/homeSections';
import { getLinkedSidebarChanges } from '@/lib/linkedIssues';
import { isListedConversation, type OverviewSessionFacts } from '@/lib/overview/overviewModel';
import { useRepositoryUrlMatcher } from '@/lib/source-control/repositoryUrlMatcher';
import { repositoryThread } from '@/lib/trackedItems/fromLinks';
import { useTrackedItems } from '@/lib/trackedItems/interest';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useHomeViewStore } from '@/stores/useHomeViewStore';
import { readTrackedPullVisualSummary, useTrackedItemsStore } from '@/stores/useTrackedItemsStore';
import { useWithoutPendingRemovals } from '@/sync/session-optimistic-edits';

export function useHomeSections() {
  const sessions = useWithoutPendingRemovals(useGlobalSessionsStore((state) => state.activeSessions));
  const records = useTrackedItemsStore((state) => state.records);
  const urlMatcher = useRepositoryUrlMatcher();
  const now = useMinuteTickerNow(true);
  const recentHours = useHomeViewStore((state) => state.recentHours);
  const { activityByRoot, asks } = useSessionSignals();
  const sentAt = useHomeViewStore((state) => state.sentAt);

  const linked = React.useMemo(() => sessions.filter(isListedConversation).map((session) => ({
    session,
    changes: isHomeFollowed(session, now)
      ? getLinkedSidebarChanges(session, urlMatcher).flatMap(({ repository, url, title }) => (
        repository ? [{ item: repositoryThread('pull', repository), url, title }] : []
      ))
      : [],
  })), [now, sessions, urlMatcher]);
  useTrackedItems(React.useMemo(() => linked.flatMap(({ changes }) => changes.map(({ item }) => item)), [linked]));

  const sections = React.useMemo(() => buildHomeSections(linked.map(({ session, changes }): OverviewSessionFacts => {
    const ask = asks.get(session.id);
    return {
      session,
      activity: activityByRoot.get(session.id) ?? null,
      blocking: ask ? (ask.kind === 'permission' ? 'permission' : 'question') : null,
      prs: changes.flatMap((change) => readTrackedPullVisualSummary(records, change) ?? []),
      prsPending: false,
      issues: [],
      worktreeDirty: null,
    };
  }), now, sentAt), [activityByRoot, asks, linked, now, records, sentAt]);
  const [held, setHeld] = React.useState<readonly string[]>([]);
  const cards = React.useMemo(() => {
    const picked = pickHomeCards(sections, now, recentHours);
    return { ...picked, active: inHeldOrder(held, picked.active) };
  }, [held, now, recentHours, sections]);
  const order = cards.active.map(({ session }) => session.id);
  if (order.join() !== held.join()) setHeld(order);
  return { sections, cards, asks };
}
