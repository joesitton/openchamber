import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';

import type { Session } from '@/lib/opencode/model';
import type { SessionTabMenuArgs } from './SessionTabsStrip';
import type { PendingBlockingRequests } from '@/sync/global-blocking-requests';

let dom: Window;
let root: Root;
let host: HTMLDivElement;
let restoreGlobals: () => void;
let restoreIndicators: () => void;
let renderStrip: (renaming?: boolean, renderMenu?: (args: SessionTabMenuArgs) => React.ReactNode) => Promise<void>;
let setPending: (entries: Array<[string, Partial<PendingBlockingRequests>]>) => Promise<void>;
let motion: ReturnType<Window['matchMedia']>;

const permission = { id: 'per_1', sessionID: 'waiting', action: 'bash', resources: [] };
const form = { id: 'frm_1', sessionID: 'waiting', title: 'Which one?' };

beforeEach(async () => {
  dom = new Window({ url: 'http://localhost' });
  motion = dom.matchMedia('(prefers-reduced-motion: reduce)');
  const globals = {
    window: dom, document: dom.document, navigator: dom.navigator, localStorage: dom.localStorage,
    matchMedia: (query: string) => query === motion.media ? motion : dom.matchMedia(query),
    Node: dom.Node, Element: dom.Element, HTMLElement: dom.HTMLElement,
    Event: dom.Event, CustomEvent: dom.CustomEvent, MouseEvent: dom.MouseEvent, KeyboardEvent: dom.KeyboardEvent,
    MutationObserver: dom.MutationObserver, ResizeObserver: dom.ResizeObserver, DOMRect: dom.DOMRect,
    getComputedStyle: dom.getComputedStyle.bind(dom),
    requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
    cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
    fetch: async (input: RequestInfo | URL) => {
      const path = new URL(input instanceof Request ? input.url : String(input), 'http://localhost').pathname;
      if (path.endsWith('/location')) return Response.json({ directory: '/repo', project: { id: 'project', directory: '/repo' } });
      if (path.endsWith('/session')) return Response.json({ data: [], cursor: {} });
      return Response.json([]);
    },
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.keys(globals).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  restoreGlobals = () => {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);

  // Base UI reads the DOM globals when its modules load.
  const { I18nProvider } = await import('@/lib/i18n');
  const { SessionTabsStrip } = await import('./SessionTabsStrip');
  const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
  const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
  const { animatedActivityIndicators } = useSessionDisplayStore.getState();
  restoreIndicators = () => useSessionDisplayStore.setState({ animatedActivityIndicators });
  useSessionDisplayStore.setState({ animatedActivityIndicators: true });
  const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
  const { useGlobalBlockingRequestsStore } = await import('@/sync/global-blocking-requests');
  const { useSessionUIStore } = await import('@/sync/session-ui-store');
  const { SyncRuntimeContext } = await import('@/sync/sync-runtime-context');
  const { ChildStoreManager } = await import('@/sync/child-store');
  const { SessionMessageLoader } = await import('@/sync/session-message-loader');
  const { opencodeClient } = await import('@/lib/opencode/client');
  const { ThemeSystemContext } = await import('@/contexts/theme-system-context');
  const { getDefaultTheme } = await import('@/lib/theme/themes');

  const childStores = new ChildStoreManager();
  const sync = {
    childStores, runtimeKey: 'test', sdk: OpenCode.make({ baseUrl: 'http://localhost' }),
    messageLoader: new SessionMessageLoader(childStores, { sdk: opencodeClient, runtimeKey: 'test' }),
    currentDirectory: { get: () => '/repo', subscribe: () => () => {} },
  };

  // SAFETY: the tab's project icon reads only `currentTheme`.
  const themeSystem = { currentTheme: getDefaultTheme(false) } as React.ContextType<typeof ThemeSystemContext>;

  const session = (id: string): Session => ({
    id, title: `Title ${id}`, projectID: 'project', directory: '/repo', cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: 1, updated: 1 },
  });
  useGlobalSessionsStore.setState({ activeSessions: [session('waiting'), session('other')] });
  useSessionUIStore.setState({ currentSessionId: 'other' });

  setPending = (entries) => act(async () => useGlobalBlockingRequestsStore.setState({
    bySession: new Map(entries.map(([id, entry]) => [id, { directory: '/repo', permissions: [], forms: [], pages: [], ...entry }])),
  }));
  renderStrip = async (renaming = false, renderMenu = () => null) => {
    await act(async () => root.render(
      <I18nProvider>
        <ThemeSystemContext.Provider value={themeSystem}>
          <SyncRuntimeContext.Provider value={sync}>
            <SessionTabsStrip renderMenu={renderMenu} suppressActiveTabControls={renaming}>
              <span>Active title</span>
            </SessionTabsStrip>
          </SyncRuntimeContext.Provider>
        </ThemeSystemContext.Provider>
      </I18nProvider>,
    ));
    await act(async () => useSessionTabsStore.setState({ tabIds: ['waiting', 'other'] }));
  };
  jest.useFakeTimers();
});

afterEach(async () => {
  await setPending([]);
  await act(async () => root.unmount());
  restoreIndicators();
  jest.useRealTimers();
  await dom.happyDOM.close();
  restoreGlobals();
});

const second = () => act(async () => { jest.advanceTimersByTime(1000); });
const tab = (id: string) => {
  const element = host.querySelector<HTMLElement>(`[data-session-tab="${id}"]`);
  if (!element) throw new Error(`Expected the ${id} tab`);
  return element;
};
const dimmed = (id: string) => [...tab(id).querySelectorAll('.waiting-dim')];

for (const [name, pending, label] of [
  ['permission', { permissions: [permission] }, 'Permission required'],
  ['question', { forms: [form] }, 'Pending question'],
] as const) {
  test(`a pending ${name} animates only its icon until it clears`, async () => {
    await renderStrip();
    await setPending([['waiting', pending]]);
    expect(dimmed('waiting')).toEqual([]);

    await second();
    expect(tab('waiting').textContent).toContain('Title waiting');
    expect(dimmed('waiting')).toEqual([]);
    const mark = tab('waiting').querySelector(`[aria-label="${label}"]`);
    expect(mark?.querySelector('[data-progress-glyph]')?.getAttribute('data-progress-glyph')).toBe(name);
    expect(tab('other').querySelector('[data-progress-glyph]')).toBeNull();
    Object.defineProperty(motion, 'matches', { value: true, configurable: true });
    await act(async () => { motion.dispatchEvent(new dom.Event('change')); });
    expect(mark?.querySelector('[data-progress-glyph]')).toBeNull();
    expect(mark?.querySelector('use')?.getAttribute('href')).toBe(name === 'permission' ? '#oc-shield' : '#oc-question');
    await setPending([]);
    expect(tab('waiting').querySelector(`[aria-label="${label}"]`)).toBeNull();
  });
}

test('the active title stays still during and after renaming a waiting tab', async () => {
  await renderStrip(true);
  await setPending([['other', { permissions: [{ ...permission, sessionID: 'other' }] }]]);
  await second();
  expect(dimmed('other')).toEqual([]);
  expect(tab('other').querySelector('[data-progress-glyph="permission"]')).not.toBeNull();

  await renderStrip(false);
  expect(dimmed('other')).toEqual([]);
  expect(tab('other').querySelector('[data-progress-glyph="permission"]')).not.toBeNull();
});

const placeRect = (element: Element, rect: () => { left: number; right: number }) => {
  element.getBoundingClientRect = () => {
    const { left, right } = rect();
    return { left, right, width: right - left, x: left, y: 0, top: 0, bottom: 40, height: 40, toJSON: () => null };
  };
};

const installResizes = () => {
  const observers = new Set<{ targets: Set<Element>; run: () => void }>();
  class ManualResizeObserver {
    private readonly entry: { targets: Set<Element>; run: () => void };
    constructor(callback: ResizeObserverCallback) {
      this.entry = { targets: new Set(), run: () => callback([], this) };
      observers.add(this.entry);
    }
    observe(element: Element) { this.entry.targets.add(element); }
    unobserve(element: Element) { this.entry.targets.delete(element); }
    disconnect() { observers.delete(this.entry); }
  }
  globalThis.ResizeObserver = ManualResizeObserver;
  return (element: Element) => act(async () => {
    for (const { targets, run } of [...observers]) if (targets.has(element)) run();
  });
};

test('the tab bar ends at the chat, whichever part of the layout moved', async () => {
  const resize = installResizes();
  const area = document.createElement('div');
  area.innerHTML = '<div data-workspace-chat="true"><div class="oc-chat-frame"></div></div>';
  area.setAttribute('data-chat-area', 'true');
  document.body.append(area);
  const column = area.querySelector('[data-workspace-chat]')!;
  const chat = area.querySelector('.oc-chat-frame')!;
  let chatRect = { left: 280, right: 1350 };
  placeRect(chat, () => chatRect);
  await renderStrip();
  const bar = host.querySelector<HTMLElement>('[role="tablist"]')!;
  placeRect(bar, () => ({ left: 300, right: 1300 }));

  for (const [moved, right] of [[column, 720], [chat, 800], [area, 900], [bar, 1000]] as const) {
    chatRect = { left: 280, right };
    await resize(moved);
    expect([bar.style.paddingLeft, bar.style.paddingRight]).toEqual(['0px', `${1300 - right}px`]);
  }
  chatRect = { left: 900, right: 1350 };
  await resize(area);
  expect([bar.style.paddingLeft, bar.style.paddingRight]).toEqual(['600px', '0px']);
});

test('a shrinking tab bar keeps the open tab in view, unless the user scrolled away from it', async () => {
  const resize = installResizes();
  await renderStrip();
  const strip = host.querySelector<HTMLElement>('.session-tabs-joined')!;
  let width = 800;
  let scrolled = 0;
  Object.defineProperty(strip, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(strip, 'scrollLeft', { configurable: true, get: () => scrolled, set: (value: number) => { scrolled = value; } });
  placeRect(strip, () => ({ left: 0, right: width }));
  placeRect(tab('other'), () => ({ left: 500 - scrolled, right: 676 - scrolled }));
  await resize(strip);

  width = 400;
  await resize(strip);
  expect(500 - scrolled).toBeGreaterThanOrEqual(0);
  expect(676 - scrolled).toBeLessThanOrEqual(400);

  scrolled = 900;
  width = 390;
  await resize(strip);
  expect(scrolled).toBe(900);
});

test('All tabs lists the tabs that need the user first and closes one without closing the list', async () => {
  const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
  await renderStrip();
  await act(async () => useSessionTabsStore.setState({ tabIds: ['other', 'waiting'] }));
  await setPending([['waiting', { permissions: [permission] }]]);
  await act(async () => { host.querySelector<HTMLElement>('[aria-label="All tabs"]')?.click(); });
  const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="command-item"]')];
  expect(rows()).toHaveLength(2);
  expect(rows()[0].textContent).toContain('Title waiting');
  expect(rows()[0].querySelector('[title="Permission required"]')).not.toBeNull();
  expect(rows()[1].textContent).toContain('Title other');

  await act(async () => { rows()[0].querySelector<HTMLElement>('[aria-label="Close tab"]')?.click(); });
  expect(useSessionTabsStore.getState().tabIds).toEqual(['other']);
  expect(rows()[0].textContent).toContain('Title other');
  const { useSessionUIStore } = await import('@/sync/session-ui-store');
  expect(useSessionUIStore.getState().currentSessionId).toBe('other');
  expect(rows().map((row) => [row.dataset.value, row.dataset.selected])).toEqual([['other', 'true'], ['waiting', 'false']]);
});

test('closing the highlighted row in All tabs highlights the row beside it', async () => {
  const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
  const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
  const [base] = useGlobalSessionsStore.getState().activeSessions;
  const ids = ['a', 'b', 'c', 'd'];
  useGlobalSessionsStore.setState((state) => ({
    activeSessions: [...state.activeSessions, ...ids.map((id) => ({ ...base, id, title: `Title ${id}` }))],
  }));
  await renderStrip();
  await act(async () => useSessionTabsStore.setState({ tabIds: ['other', ...ids] }));
  await act(async () => { host.querySelector<HTMLElement>('[aria-label="All tabs"]')?.click(); });
  const row = (id: string) => document.querySelector<HTMLElement>(`[data-slot="command-item"][data-value="${id}"]`)!;
  const highlighted = () => document.querySelector<HTMLElement>('[data-slot="command-item"][data-selected="true"]')?.dataset.value;
  const close = async (id: string) => {
    await act(async () => { row(id).dispatchEvent(new Event('pointermove', { bubbles: true })); });
    expect(highlighted()).toBe(id);
    await act(async () => { row(id).querySelector<HTMLElement>('[aria-label="Close tab"]')?.click(); });
  };

  await close('b');
  expect(highlighted()).toBe('c');
  await close('d');
  expect(highlighted()).toBe('c');
});

test('All tabs keeps typing in its search while it is open and gives it up when a tab is picked', async () => {
  const { isTypingHeldElsewhere } = await import('@/components/chat/composer/input/isTypingHeldElsewhere');
  await renderStrip();
  await act(async () => { host.querySelector<HTMLElement>('[aria-label="All tabs"]')?.click(); });
  const search = document.querySelector<HTMLElement>('[data-slot="command-input"]')!;
  const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="command-item"]')];
  await act(async () => { search.focus(); });
  await act(async () => { rows().find((row) => row.dataset.value === 'other')?.querySelector<HTMLElement>('[aria-label="Close tab"]')?.click(); });
  expect(isTypingHeldElsewhere()).toBe(true);

  await act(async () => { rows().find((row) => row.dataset.value === 'waiting')?.click(); });
  expect(isTypingHeldElsewhere()).toBe(false);
});

test('Close tab in the menu closes that tab and opens its neighbour when it was open', async () => {
  const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
  const { useSessionUIStore } = await import('@/sync/session-ui-store');
  const { SessionTabCloseItems } = await import('./SessionTabCloseItems');
  const { setCurrentSession } = useSessionUIStore.getState();
  const opened: Array<string | null> = [];
  useSessionUIStore.setState({ setCurrentSession: (id) => { opened.push(id); } });
  try {
    await renderStrip(false, (args) => <SessionTabCloseItems {...args} />);
    const trigger = host.querySelector<HTMLElement>('[data-session-tab="other"] [role="tab"]');
    await act(async () => { trigger?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); });
    await second();
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((entry) => entry.textContent === 'Close tab');
    await act(async () => { item?.click(); });
    expect(useSessionTabsStore.getState().tabIds).toEqual(['waiting']);
    expect(opened).toEqual(['waiting']);
  } finally {
    useSessionUIStore.setState({ setCurrentSession });
  }
});

test('Close other tabs leaves the tabs of another server alone', async () => {
  const { useUIStore } = await import('@/stores/useUIStore');
  const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
  const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
  const { sessionTabsPerWorkspace } = useUIStore.getState();
  const { projectSwitcher } = useSessionDisplayStore.getState();
  useUIStore.setState({ sessionTabsPerWorkspace: true });
  useSessionDisplayStore.setState({ projectSwitcher: 'row' });
  const closers = new Map<string, () => void>();
  try {
    await renderStrip(false, ({ session, closeOtherTabs }) => { closers.set(session.id, closeOtherTabs); return null; });
    await act(async () => useSessionTabsStore.setState({ tabIds: ['waiting', 'elsewhere', 'other'] }));
    await act(async () => { tab('other').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })); });
    await act(async () => closers.get('other')?.());
    expect(useSessionTabsStore.getState().tabIds).toEqual(['elsewhere', 'other']);
  } finally {
    await act(async () => {
      useUIStore.setState({ sessionTabsPerWorkspace });
      useSessionDisplayStore.setState({ projectSwitcher });
    });
  }
});

for (const perWorkspace of [false, true]) {
  test(`an archived session leaves the ${perWorkspace ? 'workspace' : 'shared'} tabs and shows its title only while open`, async () => {
    const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
    const { useSessionUIStore } = await import('@/sync/session-ui-store');
    const { useProjectsStore } = await import('@/stores/useProjectsStore');
    const { useUIStore } = await import('@/stores/useUIStore');
    const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
    const { sessionTabsPerWorkspace } = useUIStore.getState();
    const { projects } = useProjectsStore.getState();
    const tabs = useSessionTabsStore.getState();
    const { activeSessions } = useGlobalSessionsStore.getState();
    const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
    const { projectSwitcher } = useSessionDisplayStore.getState();
    useSessionDisplayStore.setState({ projectSwitcher: 'off' });
    useUIStore.setState({ sessionTabsPerWorkspace: perWorkspace });
    useProjectsStore.setState({ projects: [{ id: 'project', path: '/repo' }] });
    useSessionUIStore.setState({ currentSessionDirectory: '/repo' });
    const shown = () => [...host.querySelectorAll('[data-session-tab]')].map((element) => element.getAttribute('data-session-tab'));
    try {
      await act(async () => useGlobalSessionsStore.getState().applySnapshot(activeSessions, []));
      await renderStrip();
      expect(shown()).toEqual(['waiting', 'other']);

      const archived = activeSessions.filter(({ id }) => id === 'waiting').map((session) => ({ ...session, time: { ...session.time, archived: 2 } }));
      await act(async () => useGlobalSessionsStore.getState().applySnapshot(activeSessions.filter(({ id }) => id !== 'waiting'), archived));
      expect(shown()).toEqual(['other']);
      expect(host.textContent).not.toContain('Title waiting');

      await act(async () => useSessionUIStore.setState({ currentSessionId: 'waiting', currentSessionDirectory: '/repo' }));
      expect(shown()).toEqual(['other']);
      expect(host.querySelector('[role="tab"][data-active="true"]')?.textContent).toContain('Active title');
    } finally {
      await act(async () => {
        useSessionDisplayStore.setState({ projectSwitcher });
        useUIStore.setState({ sessionTabsPerWorkspace });
        useProjectsStore.setState({ projects });
        useSessionTabsStore.setState(tabs);
        useGlobalSessionsStore.getState().applySnapshot([], []);
      });
    }
  });
}
