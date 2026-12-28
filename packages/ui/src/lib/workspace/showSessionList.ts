import { useUIStore } from '@/stores/useUIStore';

export const showSessionList = (): void => {
  const { setSidebarOpen, setSidebarView } = useUIStore.getState();
  setSidebarView('sessions');
  setSidebarOpen(true);
};
