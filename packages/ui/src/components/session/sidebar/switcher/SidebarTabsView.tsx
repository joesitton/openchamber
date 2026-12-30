import React from 'react';
import { useShowsSidebarTabs } from '@/hooks/useShowsSidebarTabs';
import { setSidebarTabsHost } from '@/lib/sessionTabsPlace';
import { SidebarViews } from '../shell/SidebarViews';

export const SidebarTabsView: React.FC<{ isSearching: boolean; children: React.ReactNode }> = ({ isSearching, children }) => {
  const { isChosen, showsTabs } = useShowsSidebarTabs();
  const isShown = showsTabs && !isSearching;
  const host = isShown ? <div ref={setSidebarTabsHost} className="flex min-h-0 flex-1 flex-col" /> : null;
  return <SidebarViews files={isChosen ? <>{host}</> : null} showsFiles={isShown}>{children}</SidebarViews>;
};
