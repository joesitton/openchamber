import React from 'react';
import type { ProjectSwitcher } from '@/lib/sidebarSections';
import { SidebarFooter, SidebarStripFooter } from '../shell/SidebarFooter';
import { SidebarInsetLine } from '../shell/SidebarInsetLine';
import { ProjectSwitcherRow, ProjectSwitcherStrip } from './ProjectSwitcher';

export const SwitcherLayout: React.FC<{
  switcher: ProjectSwitcher;
  showsFiles: boolean;
  footer: { onOpenSettings: () => void; onOpenUpdate: () => void; showRuntimeButtons: boolean; showUpdateButton: boolean };
  children: React.ReactNode;
}> = ({ switcher, showsFiles, footer, children }) => (
  <>
    <div className="flex min-h-0 flex-1">
      {switcher === 'strip' ? (
        <ProjectSwitcherStrip footer={<SidebarStripFooter onOpenSettings={footer.onOpenSettings} showUpdateButton={footer.showUpdateButton} />} />
      ) : null}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {switcher === 'row' && showsFiles ? <div className="shrink-0 pt-1"><ProjectSwitcherRow /></div> : null}
        {children}
      </div>
    </div>
    {switcher === 'row' ? <SidebarInsetLine className="mx-2.5 mt-1.5 mb-1" /> : null}
    {switcher === 'strip' ? null : <SidebarFooter {...footer} namesRemoteOnly={switcher === 'row'} />}
  </>
);
