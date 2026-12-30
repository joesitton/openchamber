import { beforeEach, expect, test } from 'bun:test';
import { toggleContextTab } from '@/lib/paletteCommands';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { useUIStore } from '@/stores/useUIStore';
import { toggleExpandedContextZone } from './toggleExpandedZone';
import { togglePanel, toggleRailPanel, toggleSessionSidebar } from './togglePanel';
import { shownContextModes } from './zones';

const store = () => useUIStore.getState();
const shows = (mode: 'terminal' | 'git' | 'context') => shownContextModes(store().contextPanelByDirectory['/repo'], store().contextSurfaceZones).has(mode);

beforeEach(() => {
  useUIStore.setState({ contextPanelByDirectory: {}, expandedContextZone: null, contextSurfaceZones: {}, isHomeOpen: false });
});

test('without Home a panel opens, then closes', () => {
  togglePanel('/repo', 'terminal');
  expect(shows('terminal')).toBe(true);
  togglePanel('/repo', 'terminal');
  expect(shows('terminal')).toBe(false);
});

test('from Home a closed panel opens and Home closes', () => {
  store().setHomeOpen(true);
  togglePanel('/repo', 'terminal');
  expect(store().isHomeOpen).toBe(false);
  expect(shows('terminal')).toBe(true);
});

test('from Home a panel that is already open stays open', () => {
  store().openContextSurface('/repo', 'git');
  store().setHomeOpen(true);
  togglePanel('/repo', 'git');
  expect(store().isHomeOpen).toBe(false);
  expect(shows('git')).toBe(true);

  store().setHomeOpen(true);
  toggleRailPanel('/repo');
  expect(store().isHomeOpen).toBe(false);
  expect(shows('git')).toBe(true);
});

test('from Home the Context shortcut closes Home and leaves an open Context tab open', () => {
  useDirectoryStore.setState({ currentDirectory: '/repo' });
  for (const startsOpen of [false, true]) {
    expect(shows('context')).toBe(startsOpen);
    store().setHomeOpen(true);
    toggleContextTab();
    expect(store().isHomeOpen).toBe(false);
    expect(shows('context')).toBe(true);
  }
});

test('from Home the sidebar is shown whether or not it was open, without Home it toggles', () => {
  for (const isSidebarOpen of [true, false]) {
    useUIStore.setState({ isSidebarOpen, isHomeOpen: true });
    toggleSessionSidebar();
    expect(store().isHomeOpen).toBe(false);
    expect(store().isSidebarOpen).toBe(true);
  }
  toggleSessionSidebar();
  expect(store().isSidebarOpen).toBe(false);
});

test('from Home an expanded panel stays expanded', () => {
  store().openContextSurface('/repo', 'git');
  toggleExpandedContextZone('/repo');
  store().setHomeOpen(true);
  toggleExpandedContextZone('/repo');
  expect(store().isHomeOpen).toBe(false);
  expect(store().expandedContextZone).toBe('right');
});
