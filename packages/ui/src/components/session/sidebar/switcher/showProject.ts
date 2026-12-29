import { resolveEffectiveDirectory } from '@/hooks/useEffectiveDirectory';
import { CHAT_DRAFT_PROJECT_ID } from '@/lib/chatDirectories';
import { guardGuestPageLeave } from '@/lib/guests/page-dirty';
import { resolveProjectForSessionDirectory } from '@/lib/projectResolution';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { CHATS_PLACE, type SwitcherFilter } from '@/lib/sidebarSections';
import { tabsFollowSidebar } from '@/lib/sessionTabView';
import { isSidebarOnFiles } from '@/lib/workspace/fileTreePlace';
import { showSessionList } from '@/lib/workspace/showSessionList';
import { focusSidebarSection, leaveSidebarTabs } from '../sections/sectionActions';
import { showFilesOfProject } from './projectSwitcherState';

export const showSwitcherFilter = (filter: SwitcherFilter): void => {
  focusSidebarSection(filter);
  showSessionList();
};

export const showChats = (): void => {
  if (!tabsFollowSidebar()) leaveSidebarTabs();
  useSessionDisplayStore.getState().setSwitcherProjectId(CHATS_PLACE);
  showFilesOfProject(null);
  showSessionList();
};

export const startNewChat = (): void => {
  guardGuestPageLeave(() => {
    useUIStore.getState().closeMainSurfaces();
    useSessionUIStore.getState().openNewSessionDraft({ selectedProjectId: CHAT_DRAFT_PROJECT_ID, directoryOverride: null });
  });
};

export const showProject = (projectId: string | null): void => {
  if (!tabsFollowSidebar() && !isSidebarOnFiles(useUIStore.getState())) leaveSidebarTabs();
  useSessionDisplayStore.getState().setSwitcherProjectId(projectId);
  const openProject = resolveProjectForSessionDirectory(
    useProjectsStore.getState().projects,
    useSessionUIStore.getState().availableWorktreesByProject,
    resolveEffectiveDirectory() ?? null,
  );
  showFilesOfProject(projectId === openProject?.id ? null : projectId);
};
