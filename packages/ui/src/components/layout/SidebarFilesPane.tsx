import React from 'react';

import { ProjectSwitcherRow } from '@/components/session/sidebar/switcher/ProjectSwitcher';
import { useProjectSwitcher, useProjectSwitcherStore } from '@/components/session/sidebar/switcher/projectSwitcherState';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { SidebarFilesTree } from './SidebarFilesTree';

export const SidebarFilesPane: React.FC<{ visible: boolean }> = ({ visible }) => {
  const switcher = useProjectSwitcher(true);
  const filesProjectId = useProjectSwitcherStore((state) => state.filesProjectId);
  const projectDirectory = useProjectsStore((state) => state.projects.find((project) => project.id === filesProjectId)?.path);
  const [searchSlot, setSearchSlot] = React.useState<HTMLElement | null>(null);
  const [addSlot, setAddSlot] = React.useState<HTMLElement | null>(null);
  const [shown, setShown] = React.useState(visible);
  if (visible && !shown) setShown(true);
  if (!shown) return null;
  if (switcher === 'off') {
    return <div data-sidebar-files="" className="h-full min-h-0"><SidebarFilesTree visible={visible} namesFolder /></div>;
  }
  return (
    <div data-sidebar-files="" className="flex h-full min-h-0 flex-col">
      <div ref={setSearchSlot} className="shrink-0" />
      {switcher === 'row' ? <ProjectSwitcherRow filesActionsRef={setAddSlot} /> : null}
      <div className="min-h-0 flex-1">
        <SidebarFilesTree visible={visible} namesFolder shownDirectory={projectDirectory} searchSlot={searchSlot} addSlot={switcher === 'row' ? addSlot : undefined} />
      </div>
    </div>
  );
};
