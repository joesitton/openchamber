import React from 'react';
import { focusSidebarSection, leaveSidebarTabs, useSidebarSectionsUiStore, useSwitcherFilter } from '@/components/session/sidebar/sections/sectionActions';
import { useSidebarTabsChosen } from '@/lib/sessionTabsPlace';
import { useSessionMultiSelectStore } from '@/stores/useSessionMultiSelectStore';

export const useShowsSidebarTabs = () => {
  const isChosen = useSidebarTabsChosen();
  const filter = useSwitcherFilter();
  React.useEffect(() => {
    if (!isChosen) return;
    if (!useSidebarSectionsUiStore.getState().focus) focusSidebarSection('tabs');
    return useSessionMultiSelectStore.subscribe(({ enabled }, previous) => {
      if (enabled && !previous.enabled) leaveSidebarTabs();
    });
  }, [isChosen]);
  return { isChosen, showsTabs: filter === 'tabs' };
};
