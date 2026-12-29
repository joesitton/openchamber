import React from 'react';
import { useGlobalBlockingRequestsStore, type PendingBlockingRequests } from '@/sync/global-blocking-requests';
import { collectSessionAndAncestorIds } from '@/sync/global-session-status';

export const pendingTabRequest = (
  bySession: ReadonlyMap<string, PendingBlockingRequests>,
  tabId: string,
): 'permission' | 'form' | null => {
  let result: 'permission' | 'form' | null = null;
  for (const [sessionId, pending] of bySession) {
    if (sessionId !== tabId && !collectSessionAndAncestorIds(sessionId).includes(tabId)) continue;
    if (pending.permissions.length > 0) return 'permission';
    if (pending.forms.length > 0 || pending.pages.length > 0) result = 'form';
  }
  return result;
};

export const useWaitingTabIds = (tabIds: readonly string[]): readonly string[] => {
  const key = useGlobalBlockingRequestsStore((state) => (
    state.bySession.size === 0 ? '' : tabIds.filter((id) => pendingTabRequest(state.bySession, id) !== null).join('\n')
  ));
  return React.useMemo(() => (key ? key.split('\n') : []), [key]);
};
