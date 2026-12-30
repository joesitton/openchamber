import { normalizeContextPanelDirectoryKey, useUIStore } from '@/stores/useUIStore';
import type { ContextPanelMode } from '@/lib/surfaces/modes';
import { isZoneShown, railDockOf, shownContextModes } from './zones';

export const toggleRailPanel = (directory: string): void => {
  const key = normalizeContextPanelDirectoryKey(directory);
  const ui = useUIStore.getState();
  const placement = ui.contextSurfaceZones;
  const showsBeneathHome = ui.isHomeOpen && isZoneShown(ui.contextPanelByDirectory[key], placement, railDockOf(placement));
  ui.setHomeOpen(false);
  if (!showsBeneathHome) ui.toggleContextPanel(key);
};

export const toggleSessionSidebar = (): void => {
  const ui = useUIStore.getState();
  if (!ui.isHomeOpen) {
    ui.toggleSidebar();
    return;
  }
  ui.setHomeOpen(false);
  ui.setSidebarOpen(true);
};

export const togglePanel = (directory: string, mode: ContextPanelMode): void => {
  const key = normalizeContextPanelDirectoryKey(directory);
  const ui = useUIStore.getState();
  const showsBeneathHome = ui.isHomeOpen && shownContextModes(ui.contextPanelByDirectory[key], ui.contextSurfaceZones).has(mode);
  ui.setHomeOpen(false);
  if (!showsBeneathHome) ui.openContextSurface(key, mode);
};
