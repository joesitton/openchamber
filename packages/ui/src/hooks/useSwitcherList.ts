import React from 'react';
import type { useSessionProjectCollection } from '@/components/session/sidebar/list/sessionCollection';
import type { SidebarLiveFacts } from '@/components/session/sidebar/sections/workFacts';
import type { SessionOwnershipIndex } from '@/components/session/sidebar/sessions/sessionOwnership';
import { EMPTY_SWITCHER_STATUS, publishSwitcherStatus, resolveSwitcherStatus } from '@/components/session/sidebar/switcher/projectSwitcherState';
import { buildSessionRootIndex } from '@/components/session/sidebar/works/sidebarWorks';
import { isChatDirectoryPath } from '@/lib/chatDirectories';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { isSessionPinned } from '@/lib/sessionPins';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

type SwitcherListArgs = {
  enabled: boolean;
  projects: readonly { id: string; normalizedPath: string; addedAt?: number }[];
  collection: ReturnType<typeof useSessionProjectCollection>;
  ownership: SessionOwnershipIndex;
  sessionRootIndex: ReadonlyMap<string, string>;
  liveFacts: SidebarLiveFacts;
  foldedProjects: ReadonlySet<string>;
};

const idsOf = (key: string): ReadonlySet<string> => new Set(key ? key.split('\n') : []);

export const useSwitcherList = ({ enabled, projects, collection, ownership, sessionRootIndex, liveFacts, foldedProjects }: SwitcherListArgs) => {
  const [heldLiveRootIds, setHeldLiveRootIds] = React.useState<ReadonlySet<string> | null>(null);
  const [heldQuietProjectIds, setHeldQuietProjectIds] = React.useState<ReadonlySet<string> | null>(null);
  const sessionsLoaded = useGlobalSessionsStore((state) => state.hasLoaded);
  const openProjectId = useSessionUIStore((state) => (
    enabled && state.currentSessionId ? ownership.bySessionId.get(state.currentSessionId)?.projectId ?? null : null
  ));
  const listed = React.useMemo(() => {
    if (!enabled) return null;
    const { nestedSessionIds, childrenMap } = collection;
    const sessions = collection.getTimeOrderedSessions();
    return { sessions, nestedSessionIds, rootOf: buildSessionRootIndex(sessions.filter((session) => !nestedSessionIds.has(session.id)), childrenMap) };
  }, [enabled, collection]);
  const status = React.useMemo(() => {
    if (!listed) return EMPTY_SWITCHER_STATUS;
    return resolveSwitcherStatus({
      ...listed,
      live: liveFacts,
      projectOf: (sessionId) => ownership.bySessionId.get(sessionId)?.projectId ?? null,
      isChat: (session) => isChatDirectoryPath(session.directory),
      isPinned: (session) => isSessionPinned(collection.pinnedSessionIds, session.directory, session.id),
      projects: projects.filter((project) => nodeIdOfLocation(project.normalizedPath) === null),
      sessionsByProject: ownership.sessionsByProject,
      sessionsLoaded,
      openProjectId,
      now: Date.now(),
    });
  }, [collection.pinnedSessionIds, listed, liveFacts, openProjectId, ownership, projects, sessionsLoaded]);
  React.useEffect(() => { publishSwitcherStatus(status); }, [status]);

  const quietProjectKey = [...(heldQuietProjectIds ?? status.quietProjectIds)].join('\n');
  const quietProjectIds = React.useMemo(() => idsOf(quietProjectKey), [quietProjectKey]);
  const openFoldedRootId = useSessionUIStore((state) => {
    if (!openProjectId || !state.currentSessionId || !foldedProjects.has(openProjectId)) return null;
    return sessionRootIndex.get(state.currentSessionId) ?? state.currentSessionId;
  });
  const liveRootKey = React.useMemo(() => {
    const ids = new Set([...(heldLiveRootIds ?? []), ...status.liveRootIds, ...(openFoldedRootId ? [openFoldedRootId] : [])]);
    return [...ids].filter((id) => foldedProjects.has(ownership.bySessionId.get(id)?.projectId ?? '')).sort().join('\n');
  }, [foldedProjects, heldLiveRootIds, openFoldedRootId, ownership, status.liveRootIds]);
  const liveRootIds = React.useMemo(() => (enabled ? idsOf(liveRootKey) : undefined), [enabled, liveRootKey]);

  const holdSwitcherList = (): void => {
    if (!enabled) return;
    setHeldLiveRootIds(liveRootIds ?? null);
    setHeldQuietProjectIds(status.quietProjectIds);
  };
  const releaseSwitcherList = (): void => {
    setHeldLiveRootIds(null);
    setHeldQuietProjectIds(null);
  };
  return { quietProjectIds, liveRootIds, holdSwitcherList, releaseSwitcherList };
};
