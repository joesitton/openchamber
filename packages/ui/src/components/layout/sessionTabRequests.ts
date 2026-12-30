import React from 'react';
import { useGlobalBlockingRequestsStore, type PendingBlockingRequests } from '@/sync/global-blocking-requests';
import { collectSessionAndAncestorIds } from '@/sync/global-session-status';

const belongsToTab = (sessionId: string, tabId: string): boolean => (
  sessionId === tabId || collectSessionAndAncestorIds(sessionId).includes(tabId)
);

export const waitingPageTitle = (bySession: ReadonlyMap<string, PendingBlockingRequests>, tabId: string): string | undefined => {
  for (const [sessionId, { pages }] of bySession) {
    if (pages.length > 0 && belongsToTab(sessionId, tabId)) return pages[0].title;
  }
  return undefined;
};

export const pendingTabRequest = (
  bySession: ReadonlyMap<string, PendingBlockingRequests>,
  tabId: string,
): 'permission' | 'form' | null => {
  let result: 'permission' | 'form' | null = null;
  for (const [sessionId, pending] of bySession) {
    if (!belongsToTab(sessionId, tabId)) continue;
    if (pending.permissions.length > 0) return 'permission';
    if (pending.forms.length > 0 || pending.pages.length > 0) result = 'form';
  }
  return result;
};

export const tabRequestIds = (bySession: ReadonlyMap<string, PendingBlockingRequests>, tabId: string): string[] => (
  [...bySession].flatMap(([sessionId, { permissions, forms, pages }]) => (
    belongsToTab(sessionId, tabId) ? [...permissions, ...forms, ...pages].map(({ id }) => id) : []
  ))
);

export const useWaitingTabIds = (tabIds: readonly string[]): readonly string[] => {
  const key = useGlobalBlockingRequestsStore((state) => (
    state.bySession.size === 0 ? '' : tabIds.filter((id) => pendingTabRequest(state.bySession, id) !== null).join('\n')
  ));
  return React.useMemo(() => (key ? key.split('\n') : []), [key]);
};
