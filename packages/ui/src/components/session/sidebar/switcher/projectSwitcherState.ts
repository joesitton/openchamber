import { create } from 'zustand';
import type { Session } from '@/lib/opencode/model';
import { subscribeRuntimeEndpointChanged } from '@/lib/runtime-switch';
import { isWaitingOnYou } from '@/lib/sessionWorkMetadata';
import type { ProjectSwitcher } from '@/lib/sidebarSections';
import { resolveProjectSwitcher, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { clearSidebarFocus } from '../sections/sectionActions';
import type { SidebarLiveFacts } from '../sections/workFacts';

export type ProjectMark = 'needs' | 'failed' | 'running' | 'unread';

export type SwitcherStatus = {
  marks: ReadonlyMap<string, ProjectMark>;
  quietProjectIds: ReadonlySet<string>;
  /** Top-level sessions waiting for the user, in list order. */
  needs: readonly string[];
  running: number;
  /** Top-level sessions a folded project still lists: waiting, running or unread. */
  liveRootIds: ReadonlySet<string>;
};

export const EMPTY_SWITCHER_STATUS: SwitcherStatus = { marks: new Map(), quietProjectIds: new Set(), needs: [], running: 0, liveRootIds: new Set() };

type SwitcherState = {
  status: SwitcherStatus;
  /** The project whose folder the Files view shows in place of the open session's, until another session opens. */
  filesProjectId: string | null;
};

export const useProjectSwitcherStore = create<SwitcherState>(() => ({ status: EMPTY_SWITCHER_STATUS, filesProjectId: null }));

const statusKey = ({ marks, quietProjectIds, needs, running }: SwitcherStatus): string => (
  JSON.stringify([[...marks].sort(), [...quietProjectIds].sort(), needs, running])
);

export const publishSwitcherStatus = (status: SwitcherStatus): void => {
  if (statusKey(useProjectSwitcherStore.getState().status) !== statusKey(status)) useProjectSwitcherStore.setState({ status });
};

export const showFilesOfProject = (projectId: string | null): void => {
  if (useProjectSwitcherStore.getState().filesProjectId !== projectId) useProjectSwitcherStore.setState({ filesProjectId: projectId });
};

subscribeRuntimeEndpointChanged(({ runtimeKey, previousRuntimeKey }) => {
  if (runtimeKey === previousRuntimeKey) return;
  useProjectSwitcherStore.setState({ status: EMPTY_SWITCHER_STATUS, filesProjectId: null });
  useSessionDisplayStore.getState().setSwitcherProjectId(null);
});
useSessionUIStore.subscribe((state, previous) => {
  if (state.currentSessionId !== previous.currentSessionId) showFilesOfProject(null);
});

// Off takes the Needs you and Running buttons away, so a filter they set must not stay behind.
useSessionDisplayStore.subscribe((state, previous) => {
  if (state.projectSwitcher !== previous.projectSwitcher && resolveProjectSwitcher(state) === 'off' && resolveProjectSwitcher(previous) !== 'off') clearSidebarFocus();
});

export const useProjectSwitcher = (available: boolean): ProjectSwitcher => (
  useSessionDisplayStore((state) => (available ? resolveProjectSwitcher(state) : 'off'))
);

const MARK_ORDER: readonly ProjectMark[] = ['needs', 'failed', 'running', 'unread'];
const QUIET_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export const resolveSwitcherStatus = ({ sessions, nestedSessionIds, rootOf, live, projectOf, projects, sessionsByProject, sessionsLoaded, openProjectId, now }: {
  sessions: readonly Session[];
  nestedSessionIds: ReadonlySet<string>;
  rootOf: ReadonlyMap<string, string>;
  live: SidebarLiveFacts;
  projectOf: (sessionId: string) => string | null;
  projects: readonly { id: string; addedAt?: number | null }[];
  sessionsByProject: ReadonlyMap<string, readonly { time: { updated: number } }[]>;
  /** Before the session list has loaded, last use is unknown and no project is quiet. */
  sessionsLoaded: boolean;
  /** The project of the open session, which is never quiet. */
  openProjectId: string | null;
  now: number;
}): SwitcherStatus => {
  const asking = new Set([...live.blockingIds].map((id) => rootOf.get(id) ?? id));
  const marks = new Map<string, ProjectMark>();
  const liveRootIds = new Set<string>();
  const needs: string[] = [];
  let running = 0;
  for (const session of sessions) {
    if (session.time.archived || nestedSessionIds.has(session.id)) continue;
    const isRunning = live.activeIds.has(session.id);
    const needsYou = asking.has(session.id) || (!isRunning && isWaitingOnYou(session));
    if (isRunning) running += 1;
    if (needsYou) needs.push(session.id);
    const unread = live.unreadIds.has(session.id);
    let mark: ProjectMark | null = null;
    if (needsYou) mark = 'needs';
    else if (isRunning) mark = 'running';
    else if (unread) mark = live.failedIds.has(session.id) ? 'failed' : 'unread';
    if (!mark) continue;
    liveRootIds.add(session.id);
    const projectId = projectOf(session.id);
    if (projectId === null) continue;
    const current = marks.get(projectId);
    if (!current || MARK_ORDER.indexOf(mark) < MARK_ORDER.indexOf(current)) marks.set(projectId, mark);
  }
  const quietProjectIds = new Set(projects.flatMap((project) => {
    if (!sessionsLoaded || project.id === openProjectId || marks.has(project.id)) return [];
    const lastUsed = (sessionsByProject.get(project.id) ?? []).reduce((latest, session) => Math.max(latest, session.time.updated), project.addedAt ?? 0);
    return lastUsed < now - QUIET_AFTER_MS ? [project.id] : [];
  }));
  return { marks, quietProjectIds, needs, running, liveRootIds };
};

/** The next waiting session after the open one, starting over at the end. */
export const nextWaitingSession = (needs: readonly string[], currentSessionId: string | null): string | null => {
  const next = needs[(needs.indexOf(currentSessionId ?? '') + 1) % needs.length];
  return next && next !== currentSessionId ? next : null;
};

// The row's buttons are 28px (`size-7`) with a 2px gap.
const BUTTON_GAP_PX = 2;
const BUTTON_STEP_PX = 28 + BUTTON_GAP_PX;

/** The projects that fit beside All and More. The quiet ones wait under More. */
export const splitSwitcherRow = <T extends { project: { id: string } }>(
  entries: readonly T[],
  quietProjectIds: ReadonlySet<string>,
  width: number,
): { shown: T[]; rest: T[] } => {
  const slots = Math.floor((width + BUTTON_GAP_PX) / BUTTON_STEP_PX) - 1;
  if (quietProjectIds.size === 0 && entries.length <= slots) return { shown: [...entries], rest: [] };
  const shown = entries.filter((entry) => !quietProjectIds.has(entry.project.id)).slice(0, Math.max(0, slots - 1));
  return { shown, rest: entries.filter((entry) => !shown.includes(entry)) };
};

const TILE_HUES = [285, 20, 180, 55, 320, 130, 245, 95] as const;

const hashOf = (text: string): number => [...text].reduce((hash, char) => Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0, 2166136261);

/**
 * A tile color per project without one of its own. Colors differ until all are taken, and the oldest project
 * chooses first, so adding or reordering projects never recolors the others.
 */
export const projectTileColors = (projects: readonly { id: string; addedAt?: number | null }[]): ReadonlyMap<string, string> => {
  const colors = new Map<string, string>();
  const taken = new Set<number>();
  const byAge = [...projects].sort((left, right) => (left.addedAt ?? 0) - (right.addedAt ?? 0) || (left.id < right.id ? -1 : 1));
  for (const { id } of byAge) {
    if (taken.size === TILE_HUES.length) taken.clear();
    let slot = hashOf(id) % TILE_HUES.length;
    while (taken.has(slot)) slot = (slot + 1) % TILE_HUES.length;
    taken.add(slot);
    colors.set(id, `oklch(0.7 0.12 ${TILE_HUES[slot]})`);
  }
  return colors;
};

const lettersOf = (name: string): string => {
  const words = name.split(/[-_\s./]+/).filter(Boolean);
  const letters = words.length > 1 ? words.slice(0, 2).map((word) => [...word][0]).join('') : [...(words[0] ?? name)].slice(0, 2).join('');
  return letters.charAt(0).toUpperCase() + letters.slice(1);
};

/** Two letters for a project with no icon. A name that starts with another project's name is told apart by what follows it. */
export const projectLetters = (label: string, labels: readonly string[]): string => {
  const shared = labels
    .filter((other) => other !== '' && label.startsWith(other) && /^[-_\s./]/.test(label.slice(other.length)))
    .reduce((longest, other) => (other.length > longest.length ? other : longest), '');
  return lettersOf(label.slice(shared.length));
};
