import React from 'react';
import { createSessionOwnershipIndex } from '@/components/session/sidebar/sessions/sessionOwnership';
import { isChatDirectoryPath } from '@/lib/chatDirectories';
import { machineProjectAt } from '@/lib/locations/machineProjectAt';
import { useNodesStore } from '@/lib/locations/nodes-store';
import type { Session } from '@/lib/opencode/model';
import { normalizePath } from '@/lib/pathNormalization';
import { resolveProjectForSessionDirectory } from '@/lib/projectResolution';
import { CHATS_PLACE } from '@/lib/sidebarSections';
import { useSpacesStore } from '@/lib/spaces/spaces-store';
import { resolveGlobalSessionDirectory, useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { resolveProjectSwitcher, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { closedSessionTabIds, useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useWithoutPendingRemovals } from '@/sync/session-optimistic-edits';
import { useGlobalSyncStore } from '@/sync/global-sync-store';
import { useSessionUIStore } from '@/sync/session-ui-store';

export const tabsFollowSidebar = (): boolean => (
  useUIStore.getState().sessionTabsPerWorkspace && resolveProjectSwitcher(useSessionDisplayStore.getState()) !== 'off'
);

let listedOwners: { sources: readonly unknown[]; bySession: WeakMap<Session, string | null> } | null = null;

const sidebarProjectIdOf = (session: Session): string | null => {
  const { projects } = useProjectsStore.getState();
  const { availableWorktreesByProject } = useSessionUIStore.getState();
  const authoritativeProjects = useGlobalSyncStore.getState().projects;
  const sources = [projects, availableWorktreesByProject, authoritativeProjects];
  if (!listedOwners || listedOwners.sources.some((source, index) => source !== sources[index])) listedOwners = { sources, bySession: new WeakMap() };
  const known = listedOwners.bySession.get(session);
  if (known !== undefined) return known;
  const roots = projects.flatMap((project) => {
    const normalizedPath = normalizePath(project.path);
    return normalizedPath ? [{ id: project.id, normalizedPath }] : [];
  });
  const owner = createSessionOwnershipIndex([session], roots, availableWorktreesByProject, false, [], authoritativeProjects).bySessionId.get(session.id);
  const projectId = owner?.projectId ?? null;
  listedOwners.bySession.set(session, projectId);
  return projectId;
};

export const projectIdOf = (session: Session): string | null => {
  const directory = resolveGlobalSessionDirectory(session);
  if (isChatDirectoryPath(directory)) return null;
  const project = resolveProjectForSessionDirectory(useProjectsStore.getState().projects, useSessionUIStore.getState().availableWorktreesByProject, directory)
    ?? machineProjectAt(directory, session.id);
  return project?.id ?? sidebarProjectIdOf(session);
};

const sidebarTabFilter = (): ((session: Session) => boolean) | null => {
  if (!tabsFollowSidebar()) return null;
  const display = useSessionDisplayStore.getState();
  const projectId = display.switcherProjectId;
  if (projectId === CHATS_PLACE && display.showChatsSection) return (session) => isChatDirectoryPath(resolveGlobalSessionDirectory(session));
  if (!useProjectsStore.getState().projects.some((project) => project.id === projectId)) return null;
  return (session) => projectIdOf(session) === projectId;
};

export const shownSessionTabIds = (tabIds: readonly string[]): string[] => {
  const matches = sidebarTabFilter();
  if (!matches) return [...tabIds];
  const { currentSessionId } = useSessionUIStore.getState();
  const { entityById } = useGlobalSessionsStore.getState();
  return tabIds.filter((id) => {
    if (id === currentSessionId) return true;
    const session = entityById.get(id);
    return session !== undefined && matches(session);
  });
};

const subscribeToFilter = (listener: () => void): (() => void) => {
  const stores = [
    useUIStore, useSessionDisplayStore, useProjectsStore, useSessionUIStore, useGlobalSessionsStore, useGlobalSyncStore, useSpacesStore, useNodesStore,
  ];
  const stops = stores.map((store) => store.subscribe(listener));
  return () => stops.forEach((stop) => stop());
};

export const useShownSessionTabIds = (tabIds: readonly string[]): readonly string[] => {
  const readKey = () => JSON.stringify(shownSessionTabIds(tabIds));
  const key = React.useSyncExternalStore(subscribeToFilter, readKey, readKey);
  return React.useMemo(() => {
    const shown = new Set<unknown>(JSON.parse(key));
    return tabIds.filter((id) => shown.has(id));
  }, [key, tabIds]);
};

export const useClosedSessionTabs = (): Session[] => {
  const closed = useSessionTabsStore((state) => state.closed);
  const scope = useSessionTabsStore((state) => state.scope);
  const tabIds = useSessionTabsStore((state) => state.tabIds);
  const closedIds = React.useMemo(() => closedSessionTabIds({ closed, scope, tabIds }), [closed, scope, tabIds]);
  const shownIds = useShownSessionTabIds(closedIds);
  const activeSessions = useWithoutPendingRemovals(useGlobalSessionsStore((state) => state.activeSessions));
  return React.useMemo(() => {
    if (shownIds.length === 0) return [];
    const sessionsById = new Map(activeSessions.map((session) => [session.id, session]));
    return shownIds.flatMap((id) => sessionsById.get(id) ?? []);
  }, [activeSessions, shownIds]);
};

export const useTabsFollowSidebar = (): boolean => (
  React.useSyncExternalStore(subscribeToFilter, tabsFollowSidebar, tabsFollowSidebar)
);
