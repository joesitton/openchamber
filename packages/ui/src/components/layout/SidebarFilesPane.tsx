import React from 'react';

import { SidebarFilesTree } from './SidebarFilesTree';

export const SidebarFilesPane: React.FC<{ visible: boolean }> = ({ visible }) => {
  const [shown, setShown] = React.useState(visible);
  if (visible && !shown) setShown(true);
  return shown ? (
    <div data-sidebar-files="" className="h-full min-h-0">
      <SidebarFilesTree visible={visible} namesFolder />
    </div>
  ) : null;
};
