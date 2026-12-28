import { isContextWindow } from '@/lib/contextWindow/role';

export const FILE_TREE_SIDES = ['left', 'right', 'sidebar'] as const;
export type FileTreeSide = (typeof FILE_TREE_SIDES)[number];
export type SidebarView = 'sessions' | 'files';

export type FileTreePlace = { fileTreeSide: FileTreeSide; isMobile: boolean };

export const isTreeInSidebar = (state: FileTreePlace): boolean =>
  state.fileTreeSide === 'sidebar' && !state.isMobile && !isContextWindow();

export const isPanelTreeShown = (state: FileTreePlace & { contextEditorTreeVisible: boolean }): boolean =>
  state.contextEditorTreeVisible && !isTreeInSidebar(state);

export const panelTreeSide = (state: Pick<FileTreePlace, 'fileTreeSide'>): 'left' | 'right' =>
  state.fileTreeSide === 'left' ? 'left' : 'right';

export const isSidebarOnFiles = (state: FileTreePlace & { sidebarView: SidebarView }): boolean =>
  state.sidebarView === 'files' && isTreeInSidebar(state);

type PanelFiles = { tabs: readonly { mode: string; targetPath?: string | null }[] };

export const hasOpenFile = (panel: PanelFiles | undefined): boolean =>
  Boolean(panel?.tabs.some((tab) => tab.mode === 'file' && tab.targetPath));

export const sidebarStandsInForFiles = (
  state: FileTreePlace & { sidebarView: SidebarView; isSidebarOpen: boolean },
  panel: PanelFiles | undefined,
): boolean => state.isSidebarOpen && isSidebarOnFiles(state) && !hasOpenFile(panel);
