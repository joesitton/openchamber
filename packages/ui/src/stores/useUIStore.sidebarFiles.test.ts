import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { setContextActionForwarder } from '@/lib/contextWindow/routing';
import { getZoneView, sideZoneWidth } from '@/lib/workspace/zones';
import { useUIStore } from './useUIStore';

const directory = '/repo';
const original = useUIStore.getState();
const store = () => useUIStore.getState();
const panel = () => store().contextPanelByDirectory[directory];
const fileTabs = () => panel()?.tabs.filter((tab) => tab.mode === 'file') ?? [];

beforeEach(() => {
  useUIStore.setState({ ...useUIStore.getInitialState(), contextPanelByDirectory: {}, isMobile: false }, true);
});
afterEach(() => { useUIStore.setState(original, true); });

test('the file tree stays in the Files panel unless the user moves it', () => {
  expect(store().fileTreeSide).toBe('right');
  expect(store().sidebarView).toBe('sessions');
  store().openContextSurface(directory, 'file');
  expect(panel()?.isOpen).toBe(true);
  expect(store().sidebarView).toBe('sessions');
});

describe('with the file tree in the session sidebar', () => {
  beforeEach(() => store().setFileTreeSide('sidebar'));

  test('Files with no file open shows the tree in the sidebar, and again goes back to the sessions', () => {
    store().openContextSurface(directory, 'file');
    expect(store().sidebarView).toBe('files');
    expect(panel()?.isOpen ?? false).toBe(false);

    store().openContextSurface(directory, 'file');
    expect(store().sidebarView).toBe('sessions');
  });

  test('a folded sidebar opens on the files, whatever it showed before', () => {
    for (const view of ['sessions', 'files'] as const) {
      store().setSidebarView(view);
      store().setSidebarOpen(false);
      store().toggleSidebarFiles();
      expect(store().isSidebarOpen).toBe(true);
      expect(store().sidebarView).toBe('files');
    }
  });

  test('Files with a file open shows and hides the editor, not the sidebar view', () => {
    store().openContextFile(directory, '/repo/a.ts');
    store().openContextSurface(directory, 'file');
    expect(panel()?.isOpen).toBe(false);
    store().openContextSurface(directory, 'file');
    expect(panel()?.isOpen).toBe(true);
    expect(store().sidebarView).toBe('sessions');
  });

  test('closing the last file closes the panel instead of leaving it empty', () => {
    store().openContextFile(directory, '/repo/a.ts');
    store().closeContextFile(directory, '/repo/a.ts');
    expect(panel()?.isOpen).toBe(false);
    expect(fileTabs()).toEqual([]);
  });

  test('an open file takes the panel width even where the panel tree alone was showing', () => {
    store().openContextFile(directory, '/repo/a.ts');
    useUIStore.setState({ contextEditorVisible: false, contextEditorTreeVisible: true });
    const current = panel();
    if (!current) throw new Error('expected a panel');
    expect(sideZoneWidth(current, current.tabs[0], 'right', store())).toBe(640);
  });

  test('a shared Files panel does not switch the sidebar in a folder with no file open', () => {
    store().openContextFile(directory, '/repo/a.ts');
    store().setPanelsRememberedPerFolder(directory, false);
    store().showSharedContextPanels('/other', ['file']);
    expect(store().sidebarView).toBe('sessions');
    const other = store().contextPanelByDirectory['/other'];
    expect(other ? getZoneView(other, 'right').isOpen : false).toBe(false);
  });

  test('on a phone-sized screen the tree stays in the Files panel', () => {
    useUIStore.setState({ isMobile: true });
    store().openContextSurface(directory, 'file');
    expect(panel()?.isOpen).toBe(true);
    expect(store().sidebarView).toBe('sessions');
  });
});

test('moving the tree to the sidebar closes panels left with nothing but the tree and keeps open files', () => {
  store().openContextSurface(directory, 'file');
  store().openContextFile('/other', '/other/a.ts');
  store().setFileTreeSide('sidebar');
  expect(panel()?.isOpen).toBe(false);
  expect(store().contextPanelByDirectory['/other']?.isOpen).toBe(true);
  expect(store().contextPanelByDirectory['/other']?.tabs[0]?.targetPath).toBe('/other/a.ts');
});

const treeOnlyPanel = () => {
  store().setFileTreeSide('right');
  store().openContextSurface(directory, 'file');
  const current = panel();
  if (!current) throw new Error('expected a panel');
  return current;
};

test('a screen that grows past phone size closes the panel that showed only the tree', () => {
  useUIStore.setState({ isMobile: true, fileTreeSide: 'sidebar' });
  store().openContextSurface(directory, 'file');
  store().setIsMobile(false);
  expect(panel()?.isOpen).toBe(false);
  expect(fileTabs()).toEqual([]);
});

test('going back to panels remembered per folder does not bring an empty one back', () => {
  const remembered = treeOnlyPanel();
  store().setFileTreeSide('sidebar');
  useUIStore.setState({
    contextPanelByDirectory: {},
    sharedContextPanels: { open: [], remembered: { byDirectory: { [directory]: remembered }, placement: {} } },
  });
  store().setPanelsRememberedPerFolder(directory, true);
  expect(panel()?.isOpen ?? false).toBe(false);
  expect(fileTabs()).toEqual([]);
});

test('changing the setting while the panel is in its own window cleans up here and leaves that window alone', () => {
  treeOnlyPanel();
  const forwarded: string[] = [];
  setContextActionForwarder((action) => { forwarded.push(action); return true; });
  try {
    store().setFileTreeSide('sidebar');
  } finally {
    setContextActionForwarder(null);
  }
  expect(forwarded).toEqual([]);
  expect(fileTabs()).toEqual([]);
});

test('the sidebar view survives a reload', async () => {
  const options = useUIStore.persist.getOptions();
  store().setSidebarView('files');
  const saved = options.partialize?.(store());
  useUIStore.persist.setOptions({ storage: {
    getItem: () => ({ version: options.version, state: JSON.parse(JSON.stringify(saved)) }),
    setItem: () => undefined,
    removeItem: () => undefined,
  } });
  try {
    useUIStore.setState(useUIStore.getInitialState(), true);
    await useUIStore.persist.rehydrate();
    expect(store().sidebarView).toBe('files');
  } finally {
    useUIStore.persist.setOptions(options);
  }
});
