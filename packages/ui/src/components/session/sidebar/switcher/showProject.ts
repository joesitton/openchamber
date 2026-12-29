import { resolveEffectiveDirectory } from '@/hooks/useEffectiveDirectory';
import { resolveProjectForSessionDirectory } from '@/lib/projectResolution';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import type { SwitcherView } from '@/lib/sidebarSections';
import { showSessionList } from '@/lib/workspace/showSessionList';
import { clearSidebarFocus, focusSidebarSection } from '../sections/sectionActions';
import { showFilesOfProject } from './projectSwitcherState';

export const showSwitcherView = (view: SwitcherView): void => {
  focusSidebarSection(view);
  showSessionList();
};

export const showProject = (projectId: string | null): void => {
  clearSidebarFocus();
  useSessionDisplayStore.getState().setSwitcherProjectId(projectId);
  const openProject = resolveProjectForSessionDirectory(
    useProjectsStore.getState().projects,
    useSessionUIStore.getState().availableWorktreesByProject,
    resolveEffectiveDirectory() ?? null,
  );
  showFilesOfProject(projectId === openProject?.id ? null : projectId);
};
