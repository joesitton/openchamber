import React, { act } from 'react';
import { Window } from 'happy-dom';
import { expect, spyOn, test } from 'bun:test';
import type { Session } from '@/lib/opencode/model';
import type { SessionNode } from '../types';
import type { SessionProjectScrollerActions, SessionProjectScrollerView } from './SessionProjectScroller';
import type { ProjectSection } from './sessionProjectRender';

const nothing = () => undefined;
// SAFETY: the header's status mark reads only these session fields.
const nodeOf = (id: string): SessionNode => ({ session: { id, title: id, directory: '/repo', time: { created: 1, updated: 1 } } as Session, children: [], worktree: null });

test('a header is drawn again only when something it shows changes', async () => {
  const win = new Window({ url: 'http://localhost' });
  const values = { window: win, document: win.document, navigator: win.navigator, localStorage: win.localStorage, requestAnimationFrame: win.requestAnimationFrame.bind(win), cancelAnimationFrame: win.cancelAnimationFrame.bind(win), ResizeObserver: win.ResizeObserver, MutationObserver: win.MutationObserver, Node: win.Node, Element: win.Element, HTMLElement: win.HTMLElement, Event: win.Event, CustomEvent: win.CustomEvent, MouseEvent: win.MouseEvent, PointerEvent: win.PointerEvent, KeyboardEvent: win.KeyboardEvent, getComputedStyle: win.getComputedStyle.bind(win), IS_REACT_ACT_ENVIRONMENT: true };
  const previous = new Map(Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, value });
  const fetchStub = spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({}));
  // These modules read the DOM when they load, so they come after the globals.
  const { createRoot } = await import('react-dom/client');
  const { ThemeSystemProvider } = await import('@/contexts/ThemeSystemContext');
  const { I18nProvider } = await import('@/lib/i18n');
  const { ProjectHeaderRow } = await import('./ProjectHeaderRow');
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  const section: ProjectSection = { project: { id: 'repo', normalizedPath: '/repo', label: 'repo' }, groups: [] };
  const view: SessionProjectScrollerView = { homeDirectory: null, hasSessionSearchQuery: false, hideDirectoryControls: false, mobileVariant: false, alwaysShowActions: false, isVSCode: false, projectSortOrder: 'manual' };
  const toggled: string[] = [];
  const actions: SessionProjectScrollerActions = {
    group: { showMoreGroupSessions: nothing, resetGroupSessionLimit: nothing, setActiveProjectIdOnly: nothing, setSessionSwitcherOpen: nothing, openNewSessionDraft: nothing, onToggleCollapsedGroup: nothing },
    toggleProject: (id) => { toggled.push(id); },
    setActiveProjectIdOnly: nothing, setSessionSwitcherOpen: nothing, openNewSessionDraft: nothing, openNewWorktreeDialog: nothing, openWorktreesPage: nothing,
    openProjectEditDialog: nothing, removeProject: nothing, moveProject: nothing, setSingleProjectId: nothing,
  };
  let draws = 0;
  const headerActionsOf = () => { draws += 1; return { onNewSession: nothing, onNewFolder: nothing, onArchiveAll: nothing }; };
  const draw = (collapsed: boolean, collapsedNodes: SessionNode[]) => act(async () => root.render(
    <ThemeSystemProvider><I18nProvider>
      <ProjectHeaderRow section={section} collapsed={collapsed} collapsedNodes={collapsedNodes} sortGroup="projects" disabled={false} isRepo view={view} actions={actions} headerActionsOf={headerActionsOf} openSidebarMenuKey={null} setOpenSidebarMenuKey={nothing} />
    </I18nProvider></ThemeSystemProvider>,
  ));
  const drawnBy = async (render: () => Promise<void>) => { const before = draws; await render(); return draws - before; };
  try {
    const nodes = [nodeOf('one'), nodeOf('two')];
    await draw(true, nodes);
    expect(await drawnBy(() => draw(true, [...nodes]))).toBe(0);
    expect(await drawnBy(() => draw(true, [nodes[0], nodeOf('two')]))).toBeGreaterThan(0);
    expect(await drawnBy(() => draw(true, [nodes[0]]))).toBeGreaterThan(0);
    expect(await drawnBy(() => draw(false, []))).toBeGreaterThan(0);
    await act(async () => container.querySelector<HTMLButtonElement>('[data-row-drag]')?.click());
    expect(toggled).toEqual(['repo']);
  } finally {
    await act(async () => root.unmount());
    fetchStub.mockRestore();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
    await win.happyDOM.close();
  }
});
