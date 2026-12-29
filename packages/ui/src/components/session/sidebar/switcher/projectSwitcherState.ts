import { create } from 'zustand';
import type { Session } from '@/lib/opencode/model';
import { subscribeRuntimeEndpointChanged } from '@/lib/runtime-switch';
import { isWaitingOnYou } from '@/lib/sessionWorkMetadata';
import { CHATS_PLACE, type ProjectSwitcher } from '@/lib/sidebarSections';
import { resolveProjectSwitcher, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { clearSidebarFocus } from '../sections/sectionActions';
import type { SidebarLiveFacts } from '../sections/workFacts';

export type ProjectMark = 'needs' | 'failed' | 'running' | 'unread';

type PlaceStatus = { needs: number; running: number; pinned: ProjectMark | null };

export const EMPTY_PLACE_STATUS: PlaceStatus = { needs: 0, running: 0, pinned: null };

type SwitcherStatus = {
  marks: ReadonlyMap<string, ProjectMark>;
  places: ReadonlyMap<string | null, PlaceStatus>;
  quietProjectIds: ReadonlySet<string>;
  needs: readonly string[];
  liveRootIds: ReadonlySet<string>;
};

export const EMPTY_SWITCHER_STATUS: SwitcherStatus = { marks: new Map(), places: new Map(), quietProjectIds: new Set(), needs: [], liveRootIds: new Set() };

type ProjectMenuRequest = { projectId: string; anchor: HTMLElement };

type SwitcherState = {
  status: SwitcherStatus;
  filesProjectId: string | null;
  projectMenu: ProjectMenuRequest | null;
};

export const useProjectSwitcherStore = create<SwitcherState>(() => ({ status: EMPTY_SWITCHER_STATUS, filesProjectId: null, projectMenu: null }));

export const openProjectMenu = (projectMenu: ProjectMenuRequest): void => useProjectSwitcherStore.setState({ projectMenu });
export const closeProjectMenu = (): void => useProjectSwitcherStore.setState({ projectMenu: null });

const statusKey = ({ marks, places, quietProjectIds, needs }: SwitcherStatus): string => (
  JSON.stringify([[...marks].sort(), [...places].sort(), [...quietProjectIds].sort(), needs])
);

export const publishSwitcherStatus = (status: SwitcherStatus): void => {
  if (statusKey(useProjectSwitcherStore.getState().status) !== statusKey(status)) useProjectSwitcherStore.setState({ status });
};

export const showFilesOfProject = (projectId: string | null): void => {
  if (useProjectSwitcherStore.getState().filesProjectId !== projectId) useProjectSwitcherStore.setState({ filesProjectId: projectId });
};

subscribeRuntimeEndpointChanged(({ runtimeKey, previousRuntimeKey }) => {
  if (runtimeKey === previousRuntimeKey) return;
  useProjectSwitcherStore.setState({ status: EMPTY_SWITCHER_STATUS, filesProjectId: null, projectMenu: null });
  useSessionDisplayStore.getState().setSwitcherProjectId(null);
});
useSessionUIStore.subscribe((state, previous) => {
  if (state.currentSessionId !== previous.currentSessionId) showFilesOfProject(null);
});

useSessionDisplayStore.subscribe((state, previous) => {
  if (state.projectSwitcher !== previous.projectSwitcher && resolveProjectSwitcher(state) === 'off' && resolveProjectSwitcher(previous) !== 'off') clearSidebarFocus();
});

export const useProjectSwitcher = (available: boolean): ProjectSwitcher => (
  useSessionDisplayStore((state) => (available ? resolveProjectSwitcher(state) : 'off'))
);

const MARK_ORDER: readonly ProjectMark[] = ['needs', 'failed', 'running', 'unread'];
const QUIET_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

const strongerMark = (current: ProjectMark | null | undefined, mark: ProjectMark): ProjectMark => (
  current && MARK_ORDER.indexOf(current) <= MARK_ORDER.indexOf(mark) ? current : mark
);

export const resolveSwitcherStatus = ({ sessions, nestedSessionIds, rootOf, live, projectOf, isChat, isPinned, projects, sessionsByProject, sessionsLoaded, openProjectId, now }: {
  sessions: readonly Session[];
  nestedSessionIds: ReadonlySet<string>;
  rootOf: ReadonlyMap<string, string>;
  live: SidebarLiveFacts;
  projectOf: (sessionId: string) => string | null;
  isChat: (session: Session) => boolean;
  isPinned: (session: Session) => boolean;
  projects: readonly { id: string; addedAt?: number | null }[];
  sessionsByProject: ReadonlyMap<string, readonly { time: { updated: number } }[]>;
  sessionsLoaded: boolean;
  openProjectId: string | null;
  now: number;
}): SwitcherStatus => {
  const asking = new Set([...live.blockingIds].map((id) => rootOf.get(id) ?? id));
  const marks = new Map<string, ProjectMark>();
  const liveRootIds = new Set<string>();
  const needs: string[] = [];
  const places = new Map<string | null, PlaceStatus>();
  for (const session of sessions) {
    if (session.time.archived || nestedSessionIds.has(session.id)) continue;
    const isRunning = live.activeIds.has(session.id);
    const needsYou = asking.has(session.id) || (!isRunning && isWaitingOnYou(session));
    if (needsYou) needs.push(session.id);
    const unread = live.unreadIds.has(session.id);
    let mark: ProjectMark | null = null;
    if (needsYou) mark = 'needs';
    else if (isRunning) mark = 'running';
    else if (unread) mark = live.failedIds.has(session.id) ? 'failed' : 'unread';
    if (!mark) continue;
    liveRootIds.add(session.id);
    const place = isChat(session) ? CHATS_PLACE : projectOf(session.id);
    if (place !== null) marks.set(place, strongerMark(marks.get(place), mark));
    for (const key of place === null ? [null] : [null, place]) {
      const counted = places.get(key) ?? EMPTY_PLACE_STATUS;
      places.set(key, {
        needs: counted.needs + (needsYou ? 1 : 0),
        running: counted.running + (isRunning ? 1 : 0),
        pinned: isPinned(session) ? strongerMark(counted.pinned, mark) : counted.pinned,
      });
    }
  }
  const quietProjectIds = new Set(projects.flatMap((project) => {
    if (!sessionsLoaded || project.id === openProjectId || marks.has(project.id)) return [];
    const lastUsed = (sessionsByProject.get(project.id) ?? []).reduce((latest, session) => Math.max(latest, session.time.updated), project.addedAt ?? 0);
    return lastUsed < now - QUIET_AFTER_MS ? [project.id] : [];
  }));
  return { marks, places, quietProjectIds, needs, liveRootIds };
};

export const nextWaitingSession = (needs: readonly string[], currentSessionId: string | null): string | null => {
  const next = needs[(needs.indexOf(currentSessionId ?? '') + 1) % needs.length];
  return next && next !== currentSessionId ? next : null;
};

type StripSize = { width: number; height: number };

const GAP_PER_BUTTON = 1 / 14;
const PICKED_NAME_SLOTS = 3;

export const iconSlots = (strip: StripSize | null): number => {
  if (!strip || strip.height <= 0) return 0;
  const gap = strip.height * GAP_PER_BUTTON;
  return Math.floor((strip.width + gap) / (strip.height + gap) + 0.001);
};

export const splitSwitcherRow = <T extends { project: { id: string } }>(
  entries: readonly T[],
  quietProjectIds: ReadonlySet<string>,
  strip: StripSize | null,
  chosenId: string | null,
) => {
  const chosen = entries.find((entry) => entry.project.id === chosenId);
  const slots = iconSlots(strip) - (chosen ? PICKED_NAME_SLOTS : 0);
  if (quietProjectIds.size === 0 && entries.length <= slots) return { shown: [...entries], rest: [] };
  const room = Math.max(chosen ? 1 : 0, slots - 1);
  const listed = entries.filter((entry) => entry === chosen || !quietProjectIds.has(entry.project.id));
  const shown = listed.slice(0, room);
  if (chosen && !shown.includes(chosen)) shown[room - 1] = chosen;
  return { shown, rest: entries.filter((entry) => !shown.includes(entry)) };
};

const TILE_HUES = [285, 20, 180, 55, 320, 130, 245, 95] as const;

const hashOf = (text: string): number => [...text].reduce((hash, char) => Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0, 2166136261);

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

export const projectLetters = (label: string, labels: readonly string[]): string => {
  const shared = labels
    .filter((other) => other !== '' && label.startsWith(other) && /^[-_\s./]/.test(label.slice(other.length)))
    .reduce((longest, other) => (other.length > longest.length ? other : longest), '');
  return lettersOf(label.slice(shared.length));
};
