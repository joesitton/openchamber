import React from 'react';
import type { Session } from '@/lib/opencode/model';
import { buildMultiRunIndex, EMPTY_MULTI_RUN_INDEX } from '@/lib/multirun/runs';
import type { WorktreeMetadata } from '@/types/worktree';
import { normalizePath } from '../utils';

export const useSidebarRunIndex = ({ flatList, rootSessions, worktreeMetadata }: {
  flatList: boolean;
  rootSessions: readonly Session[];
  worktreeMetadata: ReadonlyMap<string, WorktreeMetadata>;
}) => {
  const latestRunIndex = React.useMemo(() => (flatList ? EMPTY_MULTI_RUN_INDEX : buildMultiRunIndex(
    rootSessions,
    (session) => normalizePath(worktreeMetadata.get(session.id)?.projectDirectory ?? session.directory ?? null),
  )), [flatList, rootSessions, worktreeMetadata]);
  const membershipRef = React.useRef<{ signature: string; map: ReadonlyMap<string, string> } | null>(null);
  const runKeyBySessionId = React.useMemo(() => {
    const signature = Array.from(latestRunIndex.runKeyBySessionId, ([id, key]) => `${id}\u0000${key}`).sort().join('\u0001');
    if (membershipRef.current?.signature !== signature) {
      membershipRef.current = { signature, map: latestRunIndex.runKeyBySessionId };
    }
    return membershipRef.current.map;
  }, [latestRunIndex]);
  return { latestRunIndex, runKeyBySessionId };
};
