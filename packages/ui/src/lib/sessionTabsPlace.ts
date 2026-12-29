import { create } from 'zustand';
import { isVSCodeRuntime } from '@/lib/desktop';
import { isSidebarOnFiles } from '@/lib/workspace/fileTreePlace';
import { resolveProjectSwitcher, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useUIStore } from '@/stores/useUIStore';

type SessionTabsPlace = 'top' | 'sidebar' | null;

export const useSidebarTabsChosen = (): boolean => {
  const hasSwitcher = useSessionDisplayStore((state) => resolveProjectSwitcher(state) !== 'off');
  const isChosen = useUIStore((state) => state.sessionTabsEnabled && state.sessionTabsInSidebar && !state.isMobile);
  return hasSwitcher && isChosen && !isVSCodeRuntime();
};

export const useSidebarListsTabs = (): boolean => {
  const isChosen = useSidebarTabsChosen();
  const isSidebarOpen = useUIStore((state) => state.isSidebarOpen);
  return isChosen && isSidebarOpen;
};

export const useSessionTabsPlace = (): SessionTabsPlace => {
  const sidebarListsTabs = useSidebarListsTabs();
  const isEnabled = useUIStore((state) => state.sessionTabsEnabled);
  const isOnFiles = useUIStore(isSidebarOnFiles);
  if (!isEnabled || isVSCodeRuntime()) return null;
  return sidebarListsTabs && !isOnFiles ? 'sidebar' : 'top';
};

export const useSidebarTabsHostStore = create<{ host: HTMLElement | null }>(() => ({ host: null }));

export const setSidebarTabsHost = (host: HTMLElement | null): void => useSidebarTabsHostStore.setState({ host });
