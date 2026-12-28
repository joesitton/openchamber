import { resolveEffectiveDirectory } from '@/hooks/useEffectiveDirectory';
import { resolveProjectForSessionDirectory } from '@/lib/projectResolution';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { clearSidebarFocus } from '../sections/sectionActions';
import { showFilesOfProject } from './projectSwitcherState';

/** Filters the sidebar to one project, or to all with null. The Files view moves to that project's folder with it. */
export const showProject = (projectId: string | null): void => {
  clearSidebarFocus();
  useSessionDisplayStore.getState().setSwitcherProjectId(projectId);
  const openProject = resolveProjectForSessionDirectory(
    useProjectsStore.getState().projects,
    useSessionUIStore.getState().availableWorktreesByProject,
    resolveEffectiveDirectory() ?? null,
  );
  // The open session's own project keeps the session's folder, which may be a worktree.
  showFilesOfProject(projectId === openProject?.id ? null : projectId);
};
