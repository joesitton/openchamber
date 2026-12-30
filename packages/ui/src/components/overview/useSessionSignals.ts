import React from 'react';
import type { Session } from '@/lib/opencode/model';
import type { OverviewActivity } from '@/lib/overview/overviewModel';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useBackgroundImagesStore } from '@/sync/background-images';
import { useBackgroundShellsStore } from '@/sync/background-shells';
import { useExtensionWaitsStore } from '@/sync/extension-waits';
import {
  useGlobalBlockingRequestsStore,
  type BlockingFormRequest,
  type BlockingPermissionRequest,
  type PendingBlockingRequests,
} from '@/sync/global-blocking-requests';
import { useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { usePrWatchStore } from '@/sync/pr-watch';
import { getChildLinkVersion, getIndexedParentId, subscribeChildLinks } from '@/sync/session-children-window';

const MAX_SUBAGENT_DEPTH = 8;

export type OverviewAsk =
  | { kind: 'permission'; request: BlockingPermissionRequest }
  | { kind: 'form'; request: BlockingFormRequest }
  | { kind: 'page'; request: PendingBlockingRequests['pages'][number] };

export const rootOf = (sessionId: string, entityById: ReadonlyMap<string, Session>): string => {
  let current = sessionId;
  for (let depth = 0; depth < MAX_SUBAGENT_DEPTH; depth += 1) {
    const parent = entityById.get(current)?.parentID ?? getIndexedParentId(current);
    if (!parent) return current;
    current = parent;
  }
  return current;
};

export function useSessionSignals() {
  const entityById = useGlobalSessionsStore((state) => state.entityById);
  const activeSessionIds = useGlobalSessionStatusStore((state) => state.activeSessionIds);
  const shellSessionIds = useBackgroundShellsStore((state) => state.sessionIds);
  const imageSessionIds = useBackgroundImagesStore((state) => state.sessionIds);
  const videoSessionIds = useBackgroundImagesStore((state) => state.videoSessionIds);
  const prWatches = usePrWatchStore((state) => state.bySession);
  const extensionWaits = useExtensionWaitsStore((state) => state.bySession);
  const blockingBySession = useGlobalBlockingRequestsStore((state) => state.bySession);

  const linkVersion = React.useSyncExternalStore(subscribeChildLinks, getChildLinkVersion, getChildLinkVersion);

  const activityByRoot = React.useMemo(() => {
    const map = new Map<string, OverviewActivity>();
    for (const id of activeSessionIds) {
      const root = rootOf(id, entityById);
      map.set(root, root === id ? 'running' : map.get(root) === 'running' ? 'running' : 'subagent');
    }
    for (const id of shellSessionIds) {
      const root = rootOf(id, entityById);
      if (!map.has(root)) map.set(root, 'shell');
    }
    for (const id of videoSessionIds) {
      const root = rootOf(id, entityById);
      if (!map.has(root)) map.set(root, 'video');
    }
    for (const id of imageSessionIds) {
      const root = rootOf(id, entityById);
      if (!map.has(root)) map.set(root, 'image');
    }
    for (const id of prWatches.keys()) {
      const root = rootOf(id, entityById);
      if (!map.has(root)) map.set(root, 'pullRequest');
    }
    for (const id of extensionWaits.keys()) {
      const root = rootOf(id, entityById);
      if (!map.has(root)) map.set(root, 'extensionWait');
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- linkVersion invalidates getIndexedParentId lookups
  }, [activeSessionIds, entityById, extensionWaits, imageSessionIds, linkVersion, videoSessionIds, prWatches, shellSessionIds]);

  const asks = React.useMemo(() => {
    const map = new Map<string, OverviewAsk>();
    for (const [sessionId, { permissions, forms, pages }] of blockingBySession) {
      const root = rootOf(sessionId, entityById);
      const held = map.get(root)?.kind;
      if (held === 'permission') continue;
      if (permissions[0]) map.set(root, { kind: 'permission', request: permissions[0] });
      else if (held === 'form') continue;
      else if (forms[0]) map.set(root, { kind: 'form', request: forms[0] });
      else if (pages[0] && !held) map.set(root, { kind: 'page', request: pages[0] });
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- linkVersion invalidates getIndexedParentId lookups
  }, [blockingBySession, entityById, linkVersion]);

  return { activityByRoot, asks };
}
