import { closedSessionTabIds, GLOBAL_SESSION_TAB_SCOPE, useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useGlobalSessionsStore, resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useUIStore } from '@/stores/useUIStore';
import { isChatDirectoryPath } from '@/lib/chatDirectories';
import { guardGuestPageLeave } from '@/lib/guests/page-dirty';
import { getRuntimeKey } from '@/lib/runtime-switch';
import { sessionTabScopeFor, sessionTabSeedFor } from '@/lib/sessionTabScope';
import { shownSessionTabIds, tabsFollowSidebar } from '@/lib/sessionTabView';
import { usePendingSessionRemovalStore, withoutPendingRemovals } from '@/sync/session-optimistic-edits';
import type { Session } from '@/lib/opencode/model';

const tabSessionsById = (): Map<string, Session> => new Map(
  withoutPendingRemovals(useGlobalSessionsStore.getState().activeSessions, usePendingSessionRemovalStore.getState().ids)
    .map((session) => [session.id, session] as const),
);

const renderableTabIds = (sessionsById: ReadonlyMap<string, Session>): string[] => (
  shownSessionTabIds(useSessionTabsStore.getState().tabIds).filter((id) => sessionsById.has(id))
);

export const activateSessionTabByIndex = (index: number): boolean => {
  const sessionsById = tabSessionsById();
  const renderable = renderableTabIds(sessionsById);
  const id = renderable.at(index);
  const session = id ? sessionsById.get(id) : null;
  if (!session) return false;
  guardGuestPageLeave(() => {
    useUIStore.getState().closeMainSurfaces();
    useSessionUIStore.getState().setCurrentSession(session.id, resolveGlobalSessionDirectory(session));
  });
  return true;
};

export const activateAdjacentSessionTab = (delta: -1 | 1): boolean => {
  const { currentSessionId, setCurrentSession } = useSessionUIStore.getState();
  const sessionsById = tabSessionsById();
  const renderable = renderableTabIds(sessionsById);
  if (!currentSessionId || renderable.length < 2) return false;
  const index = renderable.indexOf(currentSessionId);
  if (index === -1) return false;
  const nextId = renderable[(index + delta + renderable.length) % renderable.length];
  const next = sessionsById.get(nextId);
  if (!next) return false;
  setCurrentSession(next.id, resolveGlobalSessionDirectory(next));
  return true;
};

export const closeSessionTabAndActivateNeighbour = (sessionId: string): void => {
  const { tabIds, closeTab } = useSessionTabsStore.getState();
  if (!tabIds.includes(sessionId)) return;

  const latestSession = useSessionUIStore.getState();
  if (sessionId === latestSession.currentSessionId) {
    const sessionsById = tabSessionsById();
    const renderable = renderableTabIds(sessionsById);
    const index = renderable.indexOf(sessionId);
    const neighbourId = renderable[index + 1] ?? renderable[index - 1] ?? null;
    const neighbour = neighbourId ? sessionsById.get(neighbourId) : null;
    if (neighbour) {
      latestSession.setCurrentSession(neighbour.id, resolveGlobalSessionDirectory(neighbour));
    } else {
      const directory = latestSession.currentSessionDirectory;
      const stayInWorkspace = useUIStore.getState().sessionTabsPerWorkspace && directory && !isChatDirectoryPath(directory);
      latestSession.openNewSessionDraft(stayInWorkspace ? { directoryOverride: directory } : undefined);
    }
  }
  closeTab(sessionId);
};

const findClosedTabSession = (sessionId?: string): Session | undefined => {
  const sessionsById = tabSessionsById();
  const id = shownSessionTabIds(closedSessionTabIds(useSessionTabsStore.getState())).find((candidate) => (
    sessionsById.has(candidate) && (sessionId === undefined || candidate === sessionId)
  ));
  return id ? sessionsById.get(id) : undefined;
};

export const hasClosedSessionTab = (): boolean => findClosedTabSession() !== undefined;

export const reopenClosedSessionTab = (sessionId?: string): boolean => {
  const session = findClosedTabSession(sessionId);
  if (!session) return false;
  useSessionTabsStore.getState().reopenTab(session.id);
  useSessionUIStore.getState().setCurrentSession(session.id, resolveGlobalSessionDirectory(session));
  return true;
};

const seedFromLoadedSessions = (directory: string | null): string[] | null => {
  const { hasLoaded, activeSessions } = useGlobalSessionsStore.getState();
  if (!hasLoaded) return null;
  return sessionTabSeedFor(directory, activeSessions, useProjectsStore.getState().projects.map((project) => project.path));
};

export const followSessionTabMove = (sessionId: string, destinationDirectory: string): void => {
  const runtimeKey = getRuntimeKey();
  const scope = sessionTabScopeFor(runtimeKey, destinationDirectory);
  if (!scope) return;
  useSessionTabsStore.getState().followSessionMove(sessionId, scope, `${runtimeKey}|`, () => seedFromLoadedSessions(destinationDirectory));
};

export const openStartedSessionTab = (sessionId: string, starterId: string, starterDirectory: string | null = null): void => {
  const { sessionTabsEnabled, sessionTabsForStartedSessions, sessionTabsPerWorkspace } = useUIStore.getState();
  if (!sessionTabsEnabled || !sessionTabsForStartedSessions) return;
  const { addStartedTab } = useSessionTabsStore.getState();
  if (!sessionTabsPerWorkspace || tabsFollowSidebar()) {
    addStartedTab(sessionId, starterId, GLOBAL_SESSION_TAB_SCOPE, () => []);
    return;
  }
  const starter = useGlobalSessionsStore.getState().entityById.get(starterId);
  const directory = (starter ? resolveGlobalSessionDirectory(starter) : null) ?? starterDirectory;
  const scope = sessionTabScopeFor(getRuntimeKey(), directory);
  if (scope) addStartedTab(sessionId, starterId, scope, () => seedFromLoadedSessions(directory));
};

export const leaveFinishedSessions = (sessionIds: readonly string[], options?: { projectId?: string | null }): void => {
  if (sessionIds.length === 0) return;
  const finished = new Set(sessionIds);
  const { tabIds: openTabIds, removeTabs } = useSessionTabsStore.getState();
  const tabIds = shownSessionTabIds(openTabIds);
  const { currentSessionId, setCurrentSession, openNewSessionDraft } = useSessionUIStore.getState();
  if (currentSessionId && finished.has(currentSessionId)) {
    const sessionsById = tabSessionsById();
    const index = tabIds.indexOf(currentSessionId);
    const atWork = (id: string): boolean => !finished.has(id) && sessionsById.has(id);
    const neighbourId = index === -1
      ? null
      : tabIds.slice(index + 1).find(atWork) ?? [...tabIds.slice(0, index)].reverse().find(atWork) ?? null;
    const neighbour = neighbourId ? sessionsById.get(neighbourId) : null;
    if (neighbour) {
      setCurrentSession(neighbour.id, resolveGlobalSessionDirectory(neighbour));
    } else {
      const projectId = options?.projectId ?? useProjectsStore.getState().activeProjectId;
      openNewSessionDraft(projectId ? { selectedProjectId: projectId } : undefined);
    }
  }
  removeTabs(sessionIds);
};
