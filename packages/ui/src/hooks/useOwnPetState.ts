import React from 'react';

import { resolveOwnState, type PetState } from '@/components/chat/pets/petState';
import { useAskingIds } from '@/components/chat/pets/usePetTeam';
import { readSubagentActivity } from '@/components/chat/work-status/subagentActivity';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { hasActiveSubagent, useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { useDirectorySync, useSession } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { usePetActivity } from './usePetActivity';
import { useSessionActivity } from './useSessionActivity';

export const useOwnPetState = (sessionId: string, directory: string | null, answersForHelpers: boolean): PetState | 'rest' => {
  const inDirectory = directory ?? undefined;
  const { isWorking } = useSessionActivity(sessionId, inDirectory);
  const outcome = useSession(sessionId, inDirectory)?.outcome;
  const observedFailure = useGlobalSessionStatusStore((state) => state.observedById.get(sessionId)?.outcome === 'failed');
  const asksHere = useDirectorySync(
    React.useCallback((state: State) => (state.permission[sessionId]?.length ?? 0) > 0 || (state.form[sessionId]?.length ?? 0) > 0, [sessionId]),
    inDirectory,
  );
  const asksAnywhere = useGlobalBlockingRequestsStore((state) => state.bySession.has(sessionId));
  const helperAsks = useAskingIds(React.useMemo(() => (answersForHelpers ? [sessionId] : []), [answersForHelpers, sessionId])).size > 0;
  const helpersRunning = useGlobalSessionStatusStore((state) => answersForHelpers && hasActiveSubagent(sessionId, state.activeSessionIds));
  const retrying = useDirectorySync(
    React.useCallback((state: State) => (
      isWorking && readSubagentActivity(state.message[sessionId], state.part, state.session_status?.[sessionId])?.kind === 'retry'
    ), [isWorking, sessionId]),
    inDirectory,
  );
  const state = resolveOwnState({
    asksUser: asksHere || asksAnywhere || helperAsks,
    retrying,
    running: isWorking,
    helpersRunning,
    failed: outcome === 'failed' || (!outcome && observedFailure),
  });
  const activity = usePetActivity({ id: sessionId, state: 'think', running: state === 'think', hidesHelpers: !answersForHelpers }, directory);
  return state === 'think' ? activity : state;
};
