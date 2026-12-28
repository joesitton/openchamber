import React from 'react';

import { useProjectSwitcher, useProjectSwitcherStore } from '@/components/session/sidebar/switcher/projectSwitcherState';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { SidebarFilesTree } from './SidebarFilesTree';

export const SidebarFilesPane: React.FC<{ visible: boolean }> = ({ visible }) => {
  const switcher = useProjectSwitcher(true);
  const filesProjectId = useProjectSwitcherStore((state) => state.filesProjectId);
  const projectDirectory = useProjectsStore((state) => state.projects.find((project) => project.id === filesProjectId)?.path);
  const [shown, setShown] = React.useState(visible);
  if (visible && !shown) setShown(true);
  return shown ? (
    <div data-sidebar-files="" className="h-full min-h-0">
      <SidebarFilesTree visible={visible} namesFolder shownDirectory={switcher === 'off' ? undefined : projectDirectory} />
    </div>
  ) : null;
};
