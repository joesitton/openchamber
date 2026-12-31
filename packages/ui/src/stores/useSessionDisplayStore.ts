import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getSettingsSurface } from '@/lib/settings/surface';
import { getRuntimeKey, isTransientRuntimeKey, subscribeRuntimeEndpointWillChange } from '@/lib/runtime-switch';
import { isCapacitorApp } from '@/lib/platform';
import type { SettingsSurface } from '@/lib/settings/registry';
import {
  clampSessionBatchSize,
  DEFAULT_SIDEBAR_SECTIONS,
  DEFAULT_TOP_PAGES,
  hiddenSidebarSectionsSchema,
  sidebarPageIdsSchema,
  sidebarPinListsSchema,
  sidebarSectionsSchema,
  type ProjectSwitcher,
  type SidebarPinList,
  type SidebarSectionEntry,
} from '@/lib/sidebarSections';

type ProjectSortOrder = 'manual' | 'a-z' | 'z-a' | 'date-added' | 'recent';

type SidebarViewMode = 'projects' | 'timeline';
type ListSessionGrouping = 'project' | 'time';
type ProjectDisplayMode = 'all' | 'single';

type SessionDisplayStore = {
  projectSwitcher: ProjectSwitcher;
  setProjectSwitcher: (switcher: ProjectSwitcher) => void;
  switcherProjectId: string | null;
  setSwitcherProjectId: (projectId: string | null) => void;
  projectDisplayMode: ProjectDisplayMode;
  singleProjectId: string | null;
  setProjectDisplayMode: (mode: ProjectDisplayMode) => void;
  setSingleProjectId: (projectId: string) => void;
  sidebarViewMode: SidebarViewMode;
  setSidebarViewMode: (mode: SidebarViewMode) => void;
  listSessionGrouping: ListSessionGrouping;
  setListSessionGrouping: (grouping: ListSessionGrouping) => void;
  sidebarGrouping: ListSessionGrouping | null;
  setSidebarGrouping: (grouping: ListSessionGrouping) => void;
  keepWorkInPlace: boolean;
  setKeepWorkInPlace: (keep: boolean) => void;
  keepPinnedInPlace: boolean;
  setKeepPinnedInPlace: (keep: boolean) => void;
  pinnedInWork: boolean;
  splitByComputer: boolean;
  setSplitByComputer: (split: boolean) => void;
  sessionBatchSize: number | null;
  setSessionBatchSize: (size: number) => void;
  projectSessionBatchSize: number | null;
  setProjectSessionBatchSize: (size: number) => void;
  animatedActivityIndicators: boolean;
  setAnimatedActivityIndicators: (enabled: boolean) => void;
  savedSinceAnimatedByDefault: boolean;
  showChatsSection: boolean;
  chatsSectionFollowsChats: string | null;
  showWorkSection: boolean;
  showPinnedSection: boolean;
  detailedZoneRows: boolean;
  showSubagentSessions: boolean;
  showOtherMachines: boolean;
  showOtherMachinesOwner: string | null;
  setShowOtherMachines: (show: boolean) => void;
  worktreeNameByBranch: boolean;
  groupWorktreeSessions: boolean;
  flatList: boolean;
  setFlatList: (flat: boolean) => void;
  sections: SidebarSectionEntry[];
  pinLists: SidebarPinList[];
  hiddenSections: string[];
  pageOrder: string[];
  hiddenPages: string[];
  topPages: string[];
  sectionsOwner: string | null;
  setSections: (sections: SidebarSectionEntry[]) => void;
  setPinLists: (lists: SidebarPinList[]) => void;
  setHiddenSections: (ids: string[]) => void;
  setPageOrder: (ids: string[]) => void;
  setHiddenPages: (ids: string[]) => void;
  setTopPages: (ids: string[]) => void;
  showArchivedSessions: boolean;
  projectSortOrder: ProjectSortOrder;
  setShowChatsSection: (show: boolean) => void;
  setShowWorkSection: (show: boolean) => void;
  setShowPinnedSection: (show: boolean) => void;
  setDetailedZoneRows: (detailed: boolean) => void;
  setShowSubagentSessions: (show: boolean) => void;
  setWorktreeNameByBranch: (byBranch: boolean) => void;
  setGroupWorktreeSessions: (group: boolean) => void;
  setShowArchivedSessions: (show: boolean) => void;
  toggleArchivedSessions: () => void;
  setProjectSortOrder: (order: ProjectSortOrder) => void;
};

export const migrateSessionDisplayState = (
  persisted: unknown,
  version: number,
  surface: SettingsSurface = getSettingsSurface(),
): Partial<SessionDisplayStore> => {
  const state = (persisted ?? {}) as Partial<SessionDisplayStore> & {
    displayMode?: string;
    sessionGroupingMode?: string;
    stickyZoneHeaders?: boolean;
    showRecentSection?: boolean;
    worktreeSortOrder?: string;
  };
  if (version < 2) {
    state.projectSortOrder = 'manual';
  }
  if (version < 3 && state.projectSortOrder === 'recent') {
    state.projectSortOrder = 'manual';
  }
  if (version < 4) {
    delete state.displayMode;
  }
  if (version < 6) {
    delete state.sessionGroupingMode;
  }
  if (version < 7) {
    delete state.stickyZoneHeaders;
  }
  if (version < 10) {
    delete state.showRecentSection;
  }
  if (version < 11) {
    delete state.worktreeSortOrder;
  }
  if (version < 12 && surface === 'mobile' && state.sidebarViewMode !== 'projects') {
    state.detailedZoneRows = true;
  }
  return state;
};

export const resolveProjectSwitcher = ({ projectSwitcher }: Pick<SessionDisplayStore, 'projectSwitcher'>): ProjectSwitcher => {
  const surface = getSettingsSurface();
  return surface === 'desktop' || surface === 'web' ? projectSwitcher : 'off';
};

const isSwitcherOn = (state: Pick<SessionDisplayStore, 'projectSwitcher'>): boolean => resolveProjectSwitcher(state) !== 'off';

export const resolveSidebarGrouping = (
  state: Pick<SessionDisplayStore, 'projectSwitcher' | 'sidebarGrouping' | 'sidebarViewMode' | 'listSessionGrouping'>,
): ListSessionGrouping => {
  if (isSwitcherOn(state)) return 'project';
  return state.sidebarGrouping ?? (state.sidebarViewMode === 'timeline' && state.listSessionGrouping === 'time' ? 'time' : 'project');
};

export const resolveProjectSortOrder = (state: Pick<SessionDisplayStore, 'projectSwitcher' | 'projectSortOrder'>): ProjectSortOrder => (
  isSwitcherOn(state) ? 'manual' : state.projectSortOrder
);

export const isSplitByComputer = (
  state: Pick<SessionDisplayStore, 'projectSwitcher' | 'splitByComputer' | 'projectDisplayMode' | 'sidebarGrouping' | 'sidebarViewMode' | 'listSessionGrouping'>,
): boolean => state.splitByComputer && (state.projectDisplayMode === 'all' || isSwitcherOn(state) || isCapacitorApp()) && resolveSidebarGrouping(state) === 'project';

export const animatesByDefault = (): boolean => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches !== true;

export const useSessionDisplayStore = create<SessionDisplayStore>()(
  persist(
    (set) => ({
      animatedActivityIndicators: animatesByDefault(),
      savedSinceAnimatedByDefault: true,
      setAnimatedActivityIndicators: (enabled) => set({ animatedActivityIndicators: enabled }),
      projectSwitcher: 'row',
      setProjectSwitcher: (switcher) => set({ projectSwitcher: switcher }),
      switcherProjectId: null,
      setSwitcherProjectId: (projectId) => set({ switcherProjectId: projectId }),
      projectDisplayMode: 'all',
      singleProjectId: null,
      setProjectDisplayMode: (mode) => set({ projectDisplayMode: mode }),
      setSingleProjectId: (projectId) => set({ singleProjectId: projectId }),
      sidebarViewMode: 'timeline',
      setSidebarViewMode: (mode) => set({ sidebarViewMode: mode }),
      listSessionGrouping: 'project',
      setListSessionGrouping: (grouping) => set({ listSessionGrouping: grouping }),
      sidebarGrouping: null,
      setSidebarGrouping: (grouping) => set({ sidebarGrouping: grouping }),
      keepWorkInPlace: false,
      setKeepWorkInPlace: (keep) => set({ keepWorkInPlace: keep }),
      keepPinnedInPlace: true,
      setKeepPinnedInPlace: (keep) => set({ keepPinnedInPlace: keep }),
      pinnedInWork: false,
      splitByComputer: false,
      setSplitByComputer: (split) => set({ splitByComputer: split }),
      sessionBatchSize: null,
      setSessionBatchSize: (size) => set({ sessionBatchSize: clampSessionBatchSize(size) }),
      projectSessionBatchSize: null,
      setProjectSessionBatchSize: (size) => set({ projectSessionBatchSize: clampSessionBatchSize(size) }),
      showChatsSection: true,
      chatsSectionFollowsChats: null,
      showWorkSection: true,
      showPinnedSection: true,
      detailedZoneRows: getSettingsSurface() === 'mobile',
      showSubagentSessions: true,
      showOtherMachines: true,
      showOtherMachinesOwner: null,
      setShowOtherMachines: (showOtherMachines) => set({
        showOtherMachines,
        showOtherMachinesOwner: showOtherMachines ? null : getRuntimeKey(),
      }),
      worktreeNameByBranch: false,
      groupWorktreeSessions: true,
      flatList: false,
      setFlatList: (flat) => set({ flatList: flat }),
      sections: [...DEFAULT_SIDEBAR_SECTIONS],
      pinLists: [],
      hiddenSections: [],
      pageOrder: [],
      hiddenPages: [],
      topPages: [...DEFAULT_TOP_PAGES],
      sectionsOwner: null,
      setSections: (sections) => set({ sections: sidebarSectionsSchema.parse(sections), sectionsOwner: getRuntimeKey() }),
      setPinLists: (lists) => set({ pinLists: sidebarPinListsSchema.parse(lists), sectionsOwner: getRuntimeKey() }),
      setHiddenSections: (ids) => set({ hiddenSections: hiddenSidebarSectionsSchema.parse(ids), sectionsOwner: getRuntimeKey() }),
      setPageOrder: (ids) => set({ pageOrder: sidebarPageIdsSchema.parse(ids), sectionsOwner: getRuntimeKey() }),
      setHiddenPages: (ids) => set({ hiddenPages: sidebarPageIdsSchema.parse(ids), sectionsOwner: getRuntimeKey() }),
      setTopPages: (ids) => set({ topPages: sidebarPageIdsSchema.parse(ids), sectionsOwner: getRuntimeKey() }),
      showArchivedSessions: false,
      projectSortOrder: 'manual',
      setShowChatsSection: (show) => set({ showChatsSection: show, chatsSectionFollowsChats: null }),
      setShowWorkSection: (show) => set({ showWorkSection: show }),
      setShowPinnedSection: (show) => set({ showPinnedSection: show }),
      setDetailedZoneRows: (detailed) => set({ detailedZoneRows: detailed }),
      setShowSubagentSessions: (show) => set({ showSubagentSessions: show }),
      setWorktreeNameByBranch: (byBranch) => set({ worktreeNameByBranch: byBranch }),
      setGroupWorktreeSessions: (group) => set({ groupWorktreeSessions: group }),
      setShowArchivedSessions: (show) => set({ showArchivedSessions: show }),
      toggleArchivedSessions: () => set((state) => ({ showArchivedSessions: !state.showArchivedSessions })),
      setProjectSortOrder: (order) => set({ projectSortOrder: order }),
    }),
    {
      name: 'session-display-mode',
      version: 12,
      migrate: migrateSessionDisplayState,
      merge: (persisted, current) => {
        // SAFETY: `migrate` has already brought the stored state to this version's shape.
        const state = { ...(persisted as Partial<SessionDisplayStore> | undefined) };
        if (!state.savedSinceAnimatedByDefault && state.animatedActivityIndicators === false) delete state.animatedActivityIndicators;
        const sections = sidebarSectionsSchema.safeParse(state.sections ?? current.sections);
        return { ...current, ...state, sections: sections.success ? sections.data : [...DEFAULT_SIDEBAR_SECTIONS] };
      },
    },
  ),
);

export type {
  ProjectSortOrder
};

export const listsSubagentSessions = (state: Pick<SessionDisplayStore, 'flatList' | 'showSubagentSessions'>): boolean => (
  !state.flatList && state.showSubagentSessions
);

export const useSidebarRowDisplay = (): Pick<SessionDisplayStore, 'showChatsSection' | 'showSubagentSessions' | 'flatList'> => ({
  showChatsSection: useSessionDisplayStore((state) => state.showChatsSection),
  showSubagentSessions: useSessionDisplayStore(listsSubagentSessions),
  flatList: useSessionDisplayStore((state) => state.flatList),
});

export const dropSectionsOfOtherInstance = (runtimeKey: string): void => {
  const state = useSessionDisplayStore.getState();
  if (state.sectionsOwner === null || state.sectionsOwner === runtimeKey || isTransientRuntimeKey(runtimeKey)) return;
  useSessionDisplayStore.setState({ sections: [...DEFAULT_SIDEBAR_SECTIONS], pinLists: [], hiddenSections: [], pageOrder: [], hiddenPages: [], topPages: [...DEFAULT_TOP_PAGES], sectionsOwner: null });
};
subscribeRuntimeEndpointWillChange(({ runtimeKey }) => dropSectionsOfOtherInstance(runtimeKey));
queueMicrotask(() => dropSectionsOfOtherInstance(getRuntimeKey()));
