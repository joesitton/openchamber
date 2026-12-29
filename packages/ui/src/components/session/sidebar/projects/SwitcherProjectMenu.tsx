import React from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { closeProjectMenu, useProjectSwitcherStore } from '../switcher/projectSwitcherState';
import { showProject } from '../switcher/showProject';
import { showSessionList } from '@/lib/workspace/showSessionList';
import { clearSidebarFocus } from '../sections/sectionActions';
import { ProjectMenuItems, type ProjectMenuActions } from './ProjectMenuItems';
import { getProjectLabel } from './sessionProjectListActions';
import type { ProjectSection } from './sessionProjectRender';

export const SwitcherProjectMenu: React.FC<{
  sections: readonly ProjectSection[];
  repoStatus: ReadonlyMap<string, boolean | null>;
  homeDirectory: string | null;
  actionsOf: (section: ProjectSection) => ProjectMenuActions;
}> = ({ sections, repoStatus, homeDirectory, actionsOf }) => {
  const request = useProjectSwitcherStore((state) => state.projectMenu);
  const section = request ? sections.find(({ project }) => project.id === request.projectId) : undefined;
  if (!request || !section) return null;
  const { project } = section;
  const actions = actionsOf(section);
  return (
    <DropdownMenu open onOpenChange={(open) => { if (!open) closeProjectMenu(); }}>
      <DropdownMenuContent anchor={request.anchor} align="start" side="bottom" className="min-w-[180px]">
        <ProjectMenuItems
          Item={DropdownMenuItem}
          projectLabel={getProjectLabel(project, homeDirectory)}
          projectDirectory={project.normalizedPath}
          isRepo={Boolean(repoStatus.get(project.id))}
          hideDirectoryControls={false}
          {...actions}
          onNewFolder={() => {
            clearSidebarFocus();
            showProject(project.id);
            showSessionList();
            actions.onNewFolder?.();
          }}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
