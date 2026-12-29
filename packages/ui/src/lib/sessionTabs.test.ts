import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { Session } from '@/lib/opencode/model';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { GLOBAL_SESSION_TAB_SCOPE, useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { hideSessionsUntilSettled } from '@/sync/session-optimistic-edits';
import { useGlobalSyncStore } from '@/sync/global-sync-store';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { clearSidebarFocus, focusSidebarSection } from '@/components/session/sidebar/sections/sectionActions';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useUIStore } from '@/stores/useUIStore';
import { activateAdjacentSessionTab, activateSessionTabByIndex, closeSessionTabAndActivateNeighbour, openStartedSessionTab } from './sessionTabs';
import { getRuntimeKey } from './runtime-switch';
import { shownSessionTabIds } from './sessionTabView';
import { CHATS_PLACE } from './sidebarSections';

const session = (id: string): Session => ({
  id,
  projectID: 'project',
  title: id,
  cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  directory: '/workspace',
  time: { created: 1, updated: 1 },
});

describe('activateSessionTabByIndex', () => {
  const original = useSessionUIStore.getState();

  afterEach(() => {
    useSessionUIStore.setState({ currentSessionId: original.currentSessionId, setCurrentSession: original.setCurrentSession });
  });

  test('skips a session waiting on its delete, as its tab is not shown', () => {
    const opened: Array<string | null> = [];
    useGlobalSessionsStore.getState().upsertSessions([session('a'), session('b'), session('c')]);
    useSessionTabsStore.setState({ tabIds: ['a', 'b', 'c'], previewTabId: null, pinOnOpenIds: [], scope: GLOBAL_SESSION_TAB_SCOPE, sets: {} });
    useSessionUIStore.setState({ currentSessionId: 'c', setCurrentSession: (id) => { opened.push(id); } });
    const release = hideSessionsUntilSettled(['a']);

    expect(activateSessionTabByIndex(0)).toBe(true);
    release();

    expect(opened).toEqual(['b']);
  });
});

describe('a tab for a session an agent starts', () => {
  const ui = useUIStore.getState();
  const display = useSessionDisplayStore.getState();
  const tabs = () => useSessionTabsStore.getState();

  beforeEach(() => {
    useGlobalSessionsStore.getState().upsertSessions([{ ...session('lead'), directory: '/app' }]);
    useSessionTabsStore.setState({ tabIds: ['lead', 'other'], previewTabId: null, pinOnOpenIds: [], startedBy: {}, scope: GLOBAL_SESSION_TAB_SCOPE, sets: {} });
    useUIStore.setState({ sessionTabsEnabled: true, sessionTabsPerWorkspace: false, sessionTabsForStartedSessions: true });
  });

  afterEach(() => {
    useUIStore.setState({ sessionTabsEnabled: ui.sessionTabsEnabled, sessionTabsPerWorkspace: ui.sessionTabsPerWorkspace, sessionTabsForStartedSessions: ui.sessionTabsForStartedSessions });
    useSessionDisplayStore.setState({ projectSwitcher: display.projectSwitcher });
  });

  test('opens beside its starter only while both switches are on', () => {
    useUIStore.setState({ sessionTabsForStartedSessions: false });
    openStartedSessionTab('new', 'lead');
    useUIStore.setState({ sessionTabsForStartedSessions: true, sessionTabsEnabled: false });
    openStartedSessionTab('new', 'lead');
    expect(tabs().tabIds).toEqual(['lead', 'other']);

    useUIStore.setState({ sessionTabsEnabled: true });
    openStartedSessionTab('new', 'lead');
    expect(tabs().tabIds).toEqual(['lead', 'new', 'other']);
  });

  test('with separate tabs per folder it joins the folder of its starter', () => {
    const starterScope = `${getRuntimeKey()}|/app`;
    useUIStore.setState({ sessionTabsPerWorkspace: true });
    useSessionDisplayStore.setState({ projectSwitcher: 'off' });
    useSessionTabsStore.setState({ scope: `${getRuntimeKey()}|/elsewhere`, tabIds: ['x'], sets: { [starterScope]: { tabIds: ['lead'], previewTabId: null } } });
    openStartedSessionTab('new', 'lead');
    expect(tabs().tabIds).toEqual(['x']);
    expect(tabs().sets[starterScope]?.tabIds).toEqual(['lead', 'new']);
  });

  test('a starter that is not in the loaded list is placed by the folder the event names', () => {
    const starterScope = `${getRuntimeKey()}|/app`;
    useUIStore.setState({ sessionTabsPerWorkspace: true });
    useSessionDisplayStore.setState({ projectSwitcher: 'off' });
    useSessionTabsStore.setState({ scope: starterScope, tabIds: ['lead'], sets: {} });
    openStartedSessionTab('new', 'subagent', '/app');
    expect(tabs().tabIds).toEqual(['lead', 'new']);
  });

  test('with the project switcher in use there is one set for all folders', () => {
    useUIStore.setState({ sessionTabsPerWorkspace: true });
    useSessionDisplayStore.setState({ projectSwitcher: 'row' });
    openStartedSessionTab('new', 'lead');
    expect(tabs().tabIds).toEqual(['lead', 'new', 'other']);
  });
});

describe('tabs that follow the project switcher', () => {
  const ui = useSessionUIStore.getState();
  const display = useSessionDisplayStore.getState();
  const projects = useProjectsStore.getState();
  const opened: Array<string | null> = [];
  const shown = () => shownSessionTabIds(useSessionTabsStore.getState().tabIds);

  beforeEach(() => {
    opened.length = 0;
    useProjectsStore.setState({ projects: [{ id: 'app', path: '/app' }, { id: 'site', path: '/site' }] });
    useGlobalSessionsStore.getState().upsertSessions([
      { ...session('app-1'), directory: '/app' }, { ...session('site-1'), directory: '/site' },
      { ...session('app-wt'), directory: '/trees/feature' }, { ...session('app-2'), directory: '/app' },
    ]);
    useSessionTabsStore.setState({ tabIds: ['app-1', 'site-1', 'app-wt', 'app-2'], previewTabId: null, pinOnOpenIds: [], scope: GLOBAL_SESSION_TAB_SCOPE, sets: {} });
    useUIStore.setState({ sessionTabsPerWorkspace: true });
    useSessionDisplayStore.setState({ projectSwitcher: 'row', switcherProjectId: 'app' });
    useSessionUIStore.setState({
      currentSessionId: 'app-1',
      availableWorktreesByProject: new Map([['/app', [{ path: '/trees/feature', projectDirectory: '/app', branch: 'feature', label: 'feature' }]]]),
      setCurrentSession: (id) => { opened.push(id); },
    });
  });

  afterEach(() => {
    clearSidebarFocus();
    useUIStore.setState({ sessionTabsPerWorkspace: false });
    useSessionDisplayStore.setState({ projectSwitcher: display.projectSwitcher, switcherProjectId: display.switcherProjectId });
    useSessionUIStore.setState({ currentSessionId: ui.currentSessionId, availableWorktreesByProject: ui.availableWorktreesByProject, setCurrentSession: ui.setCurrentSession });
    useProjectsStore.setState({ projects: projects.projects });
  });

  test("a picked project shows its tabs with its worktrees', and All shows every tab", () => {
    expect(shown()).toEqual(['app-1', 'app-wt', 'app-2']);
    useSessionDisplayStore.setState({ switcherProjectId: null });
    expect(shown()).toEqual(['app-1', 'site-1', 'app-wt', 'app-2']);
  });

  test('Active keeps the tabs of the project, Chats shows only chats, and the open session always keeps its tab', () => {
    focusSidebarSection('active');
    expect(shown()).toEqual(['app-1', 'app-wt', 'app-2']);
    clearSidebarFocus();
    useSessionDisplayStore.setState({ switcherProjectId: CHATS_PLACE });
    expect(shown()).toEqual(['app-1']);
    useSessionDisplayStore.setState({ switcherProjectId: 'app' });
    useSessionUIStore.setState({ currentSessionId: 'site-1' });
    expect(shown()).toEqual(['app-1', 'site-1', 'app-wt', 'app-2']);
  });

  test('a session whose worktree is gone keeps its tab in the project the sidebar lists it under', () => {
    const { projects: syncProjects } = useGlobalSyncStore.getState();
    useGlobalSessionsStore.getState().upsertSessions([{ ...session('gone'), projectID: 'oc-app', directory: '/trees/removed' }]);
    useSessionTabsStore.setState({ tabIds: ['app-1', 'gone'] });
    expect(shown()).toEqual(['app-1']);
    // SAFETY: the ownership rule reads only a project's id and worktree.
    useGlobalSyncStore.setState({ projects: [{ id: 'oc-app', worktree: '/app' }] as typeof syncProjects });
    expect(shown()).toEqual(['app-1', 'gone']);
    useSessionDisplayStore.setState({ switcherProjectId: 'site' });
    expect(shown()).toEqual(['app-1']);
    useGlobalSyncStore.setState({ projects: syncProjects });
  });

  test('the setting off, or the switcher off, hides nothing', () => {
    useUIStore.setState({ sessionTabsPerWorkspace: false });
    expect(shown()).toHaveLength(4);
    useUIStore.setState({ sessionTabsPerWorkspace: true });
    useSessionDisplayStore.setState({ projectSwitcher: 'off' });
    expect(shown()).toHaveLength(4);
  });

  test('shortcuts and closing go to the next shown tab and leave hidden ones open', () => {
    activateAdjacentSessionTab(1);
    activateSessionTabByIndex(1);
    closeSessionTabAndActivateNeighbour('app-1');
    expect(opened).toEqual(['app-wt', 'app-wt', 'app-wt']);
    expect(useSessionTabsStore.getState().tabIds).toEqual(['site-1', 'app-wt', 'app-2']);
  });
});
