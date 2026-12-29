import React from 'react';
import type { ProjectSwitcher } from '@/lib/sidebarSections';
import { SidebarFooter, SidebarStripFooter } from '../shell/SidebarFooter';
import { SidebarInsetLine } from '../shell/SidebarInsetLine';
import { ProjectSwitcherStrip } from './ProjectSwitcher';
import { SwitcherFooterPages } from './SwitcherPages';

export const SwitcherLayout: React.FC<{
  switcher: ProjectSwitcher;
  footer: { onOpenSettings: () => void; onOpenUpdate: () => void; showRuntimeButtons: boolean; showUpdateButton: boolean };
  children: React.ReactNode;
}> = ({ switcher, footer, children }) => (
  <>
    <div className="flex min-h-0 flex-1">
      {switcher === 'strip' ? (
        <ProjectSwitcherStrip footer={<SidebarStripFooter onOpenSettings={footer.onOpenSettings} showUpdateButton={footer.showUpdateButton} />} />
      ) : null}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </div>
    </div>
    {switcher === 'row' ? <SidebarInsetLine className="mx-2.5 mt-1.5 mb-1" /> : null}
    {switcher === 'strip' ? null : <SidebarFooter {...footer} namesRemoteOnly={switcher === 'row'} pages={switcher === 'row' ? <SwitcherFooterPages /> : null} />}
  </>
);
