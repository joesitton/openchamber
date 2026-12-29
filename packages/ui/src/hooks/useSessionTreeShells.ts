import React from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { backgroundShellsOfSessions, sessionsInTree, useBackgroundShellsStore, type TrackedShell } from '@/sync/background-shells';

export const useSessionTreeIds = (sessionId: string, workingSessionIds: ReadonlySet<string>): ReadonlySet<string> => {
  const treeKey = useGlobalSessionsStore(React.useCallback((state) => (
    workingSessionIds.size === 0
      ? ''
      : sessionsInTree(workingSessionIds, sessionId, (id) => state.entityById.get(id)?.parentID ?? undefined).join('\n')
  ), [sessionId, workingSessionIds]));
  return React.useMemo(() => new Set(treeKey ? treeKey.split('\n') : []), [treeKey]);
};

export const useSessionTreeShells = (sessionId: string): TrackedShell[] => {
  const treeIds = useSessionTreeIds(sessionId, useBackgroundShellsStore((state) => state.sessionIds));
  return useBackgroundShellsStore(useShallow(React.useCallback((state) => (
    treeIds.size === 0 ? [] : backgroundShellsOfSessions(state.byId, treeIds)
  ), [treeIds])));
};
