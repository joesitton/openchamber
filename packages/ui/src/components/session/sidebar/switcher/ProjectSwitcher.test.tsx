import { afterAll, afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import React, { act } from 'react';
import { Window } from 'happy-dom';

// React and Base UI read the DOM globals when they load, so these go in first.
const browser = new Window({ url: 'http://localhost' });
const descriptors = new Map<string, PropertyDescriptor | undefined>();
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, Event: browser.Event, CustomEvent: browser.CustomEvent, MouseEvent: browser.MouseEvent, KeyboardEvent: browser.KeyboardEvent,
  navigator: browser.navigator, localStorage: browser.localStorage, Element: browser.Element, HTMLElement: browser.HTMLElement,
  Node: browser.Node, Text: browser.Text, Document: browser.Document, DocumentFragment: browser.DocumentFragment,
  ShadowRoot: browser.ShadowRoot, MutationObserver: browser.MutationObserver, SVGElement: browser.SVGElement,
  ResizeObserver: browser.ResizeObserver, getComputedStyle: browser.getComputedStyle.bind(browser),
  requestAnimationFrame: browser.requestAnimationFrame.bind(browser), cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  IS_REACT_ACT_ENVIRONMENT: true,
})) {
  descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, key, { value, configurable: true });
}
// happy-dom lays nothing out; the row needs a width to show icons, and the list a height to draw rows.
Object.defineProperty(browser.HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 600 });
Object.defineProperty(browser.HTMLElement.prototype, 'getBoundingClientRect', { configurable: true, value: () => new browser.DOMRect(0, 0, 300, 28) });
const originalFetch = globalThis.fetch;
const fakeFetch = async (input: RequestInfo | URL): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : String(input), 'http://localhost');
  if (url.pathname === '/api/config/settings') return new Response(null, { status: 204 });
  if (url.pathname.includes('session')) return new Response(null, { status: 503 });
  return Response.json({ home: '/home', chatsRoot: '/managed/chats', directory: '/home', project: { directory: '/home' }, data: [], files: [], items: [] });
};
globalThis.fetch = fakeFetch;

const { createRoot } = await import('react-dom/client');
const { I18nProvider } = await import('@/lib/i18n');
const { TooltipProvider } = await import('@/components/ui/tooltip');
const { RuntimeAPIProvider } = await import('@/contexts/RuntimeAPIProvider');
const { ThemeSystemProvider } = await import('@/contexts/ThemeSystemContext');
const { createWebAPIs } = await import('../../../../../../web/src/api');
const { OpenCode } = await import('@opencode/client');
const { SyncProvider } = await import('@/sync/sync-context');
const { useProjectsStore } = await import('@/stores/useProjectsStore');
const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
const { SessionSidebar } = await import('@/components/session/SessionSidebar');
const { SidebarFilesPane } = await import('@/components/layout/SidebarFilesPane');
const { SidebarSectionsManager } = await import('../sections/SidebarSectionsManager');
const { useUIStore } = await import('@/stores/useUIStore');
const { useSessionMultiSelectStore } = await import('@/stores/useSessionMultiSelectStore');
const { useSidebarTabsHostStore } = await import('@/lib/sessionTabsPlace');
const { clearSidebarFocus, closeSectionsManager, openSectionsManager, setSwitcherPageShown } = await import('../sections/sectionActions');
const { EMPTY_SIDEBAR_SECTION_FILTER } = await import('@/lib/sidebarSections');
const { ensureChatsRootDirectory } = await import('@/lib/chatDirectories');
const { useProjectSwitcherStore } = await import('./projectSwitcherState');
const { ProjectSwitcherRow } = await import('./ProjectSwitcher');

const apis = createWebAPIs();
const sdk = OpenCode.make({ baseUrl: 'http://sidebar.test', fetch: () => new Promise<Response>(() => undefined) });
let root: ReturnType<typeof createRoot>;
const render = (node: React.ReactNode) => act(async () => root.render(
  <RuntimeAPIProvider apis={apis}><ThemeSystemProvider><I18nProvider><TooltipProvider><SyncProvider sdk={sdk} directory="">{node}</SyncProvider></TooltipProvider></I18nProvider></ThemeSystemProvider></RuntimeAPIProvider>,
));

beforeEach(() => {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  closeSectionsManager();
  document.body.replaceChildren();
  useSessionDisplayStore.setState(useSessionDisplayStore.getInitialState());
  useProjectsStore.setState(useProjectsStore.getInitialState());
});

afterAll(async () => {
  globalThis.fetch = originalFetch;
  await browser.happyDOM.close();
  for (const [key, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test('the project row stays in the Files view, and its icons move the tree to another project', async () => {
  useProjectsStore.setState({ projects: [{ id: 'one', path: '/repos/one', label: 'one' }, { id: 'two', path: '/repos/two', label: 'two' }] });
  const files = <SidebarFilesPane visible />;
  await render(<SessionSidebar isVisible={false} filesView={files} showsFiles />);
  const icons = () => [...document.querySelectorAll<HTMLButtonElement>('button[aria-label="two"]')].filter((button) => !button.closest('.invisible'));
  expect(icons()).toHaveLength(1);
  await act(async () => icons()[0]!.click());
  expect(useProjectSwitcherStore.getState().filesProjectId).toBe('two');
  expect(icons()[0]!.getAttribute('aria-pressed')).toBe('true');

  await render(<SessionSidebar filesView={files} showsFiles={false} />);
  expect(icons()).toHaveLength(1);
});

for (const direction of ['ltr', 'rtl'] as const) {
  test(`only the projects scroll, and a hidden one that wants attention is marked at its edge (${direction})`, async () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const at = [-120, -90, 10, 40, 210, 240];
    useProjectsStore.setState({ projects: ids.map((id) => ({ id, path: `/repos/${id}`, label: id })), manualProjectOrder: ids });
    const layout = spyOn(browser.HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: { dataset: DOMStringMap }) {
      const index = ids.indexOf(this.dataset.switcherProject ?? '');
      if (index < 0) return new browser.DOMRect(0, 0, 100, 28);
      const start = at[index]!;
      return new browser.DOMRect(direction === 'rtl' ? 100 - start - 28 : start, 0, 28, 28);
    });
    const scrolled: number[] = [];
    const scroll = spyOn(browser.HTMLElement.prototype, 'scrollBy').mockImplementation((options) => { scrolled.push(Object.assign({ left: 0 }, options).left); });
    const mark = (marks: [string, 'needs' | 'failed' | 'running' | 'unread'][]) => act(async () => useProjectSwitcherStore.setState((state) => ({ status: { ...state.status, marks: new Map(marks) } })));
    const cue = (edge: 'start' | 'end') => document.querySelector<HTMLButtonElement>(`[data-switcher-cue="${edge}"]:not([aria-hidden])`);
    try {
      await render(<div style={{ direction }}><ProjectSwitcherRow /></div>);
      const projects = document.querySelector('[role="group"]')!;
      expect(projects.querySelectorAll('button')).toHaveLength(ids.length);

      await mark([['c', 'needs'], ['a', 'running'], ['f', 'running']]);
      expect(cue('start')).toBeNull();
      expect(cue('end')).toBeNull();

      await mark([['a', 'unread'], ['b', 'unread'], ['e', 'unread'], ['f', 'needs']]);
      expect(cue('start')?.getAttribute('aria-label')).toBe('b · Unread');
      expect(cue('end')?.getAttribute('aria-label')).toBe('f · Needs you');

      await act(async () => cue('end')!.click());
      expect(scrolled).toEqual([direction === 'rtl' ? -204 : 204]);

      await mark([]);
      expect(cue('start')).toBeNull();
      expect(cue('end')).toBeNull();
    } finally {
      layout.mockRestore();
      scroll.mockRestore();
      await mark([]);
    }
  });
}

test('the tree puts its "+" in the project row, and in its own menu when the projects are a strip', async () => {
  useProjectsStore.setState({ projects: [{ id: 'one', path: '/repos/one', label: 'one' }] });
  useProjectSwitcherStore.setState({ filesProjectId: 'one' });
  const add = () => document.querySelectorAll('[data-sidebar-files] button[aria-label="New file, folder, or upload"]').length;
  await render(<SessionSidebar isVisible={false} filesView={<SidebarFilesPane visible />} showsFiles />);
  expect(add()).toBe(1);
  await act(async () => useSessionDisplayStore.getState().setProjectSwitcher('strip'));
  expect(add()).toBe(0);
});

test('the sidebar starts on the tabs when they live there, and any place or filter leads back to sessions', async () => {
  useProjectsStore.setState({ projects: [{ id: 'one', path: '/repos/one', label: 'one' }] });
  const before = useUIStore.getState();
  const button = (name: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
  const isPressed = (name: string) => button(name)?.getAttribute('aria-pressed');
  const showsTabs = () => useSidebarTabsHostStore.getState().host !== null;
  try {
    useUIStore.setState({ sessionTabsEnabled: true, sessionTabsInSidebar: false, sessionTabsPerWorkspace: false, isSidebarOpen: true, isMobile: false });
    await render(<SessionSidebar />);
    expect(button('Open tabs')).toBeNull();

    await act(async () => useUIStore.getState().setSessionTabsInSidebar(true));
    expect([showsTabs(), isPressed('Open tabs'), isPressed('All projects')]).toEqual([true, 'true', 'false']);

    await act(async () => button('one')!.click());
    expect([showsTabs(), isPressed('Open tabs'), isPressed('one')]).toEqual([false, 'false', 'true']);
    await act(async () => button('Open tabs')!.click());
    expect(showsTabs()).toBe(true);
    await act(async () => button('Open tabs')!.click());
    expect(showsTabs()).toBe(false);

    for (const listCommand of [
      () => useSessionMultiSelectStore.getState().toggleMode(),
      () => button('Chats')!.click(),
    ]) {
      await act(async () => button('Open tabs')!.click());
      expect(showsTabs()).toBe(true);
      await act(async () => listCommand());
      expect(showsTabs()).toBe(false);
    }

    await act(async () => useUIStore.setState({ isSidebarOpen: false }));
    expect(button('Open tabs')).toBeNull();
    await act(async () => useUIStore.setState({ isSidebarOpen: true }));
    expect(showsTabs()).toBe(false);

    await act(async () => useUIStore.setState({ sessionTabsPerWorkspace: true }));
    await act(async () => button('Open tabs')!.click());
    await act(async () => button('All projects')!.click());
    expect([showsTabs(), isPressed('All projects')]).toEqual([true, 'true']);
  } finally {
    clearSidebarFocus();
    useSessionMultiSelectStore.setState(useSessionMultiSelectStore.getInitialState());
    useUIStore.setState(before);
  }
});

test('"+" on the Chats heading in VS Code opens the chat, not only a draft', async () => {
  await ensureChatsRootDirectory();
  Object.assign(browser, { __VSCODE_CONFIG__: { workspaceFolders: [] } });
  const views: unknown[] = [];
  const onNavigate = (event: Event) => { if (event instanceof CustomEvent) views.push(event.detail); };
  window.addEventListener('openchamber:navigate', onNavigate);
  try {
    await render(<SessionSidebar />);
    const add = document.querySelector<HTMLButtonElement>('.group\\/chats button[aria-label="New session"]');
    expect(add).not.toBeNull();
    await act(async () => add!.click());
    expect(views).toEqual([{ view: 'chat' }]);
  } finally {
    window.removeEventListener('openchamber:navigate', onNavigate);
    Reflect.deleteProperty(browser, '__VSCODE_CONFIG__');
  }
});

test('the panel lists each page and only project groups with the switcher on, and every section with it off', async () => {
  const filter = { ...EMPTY_SIDEBAR_SECTION_FILTER, projectIds: ['one'] };
  const custom = (id: string, name: string, grouping: 'project' | 'time') => ({ kind: 'custom' as const, id, name, grouping, filter, claims: true, hideWhenEmpty: false });
  const { sections } = useSessionDisplayStore.getInitialState();
  useSessionDisplayStore.setState({ keepPinnedInPlace: true, sections: [...sections, custom('g', 'Personal', 'project'), custom('s', 'Recent work', 'time')] });
  const anchor = React.createRef<HTMLElement>();
  openSectionsManager();
  await render(<SidebarSectionsManager anchor={anchor} trigger={anchor} pages />);
  const text = () => document.body.textContent ?? '';
  const toggle = (name: string) => document.querySelector<HTMLElement>(`[aria-label="Show ${name}"]`);
  expect(toggle('Archive')).not.toBeNull();
  expect(toggle('Personal')).not.toBeNull();
  expect(text()).toContain('Other projects');
  expect(toggle('Recent work')).toBeNull();
  expect(toggle('In work')).toBeNull();

  await act(async () => useSessionDisplayStore.getState().setProjectSwitcher('off'));
  expect(toggle('Recent work')).not.toBeNull();
  expect(toggle('Pages')).not.toBeNull();
  expect(text()).toContain('Also in projects');
});

test('All projects and a selected project have their own Show more size, and changing the first keeps the second', async () => {
  useSessionDisplayStore.setState({ sessionBatchSize: 15, projectSessionBatchSize: null });
  const anchor = React.createRef<HTMLElement>();
  openSectionsManager();
  await render(<SidebarSectionsManager anchor={anchor} trigger={anchor} pages />);
  const field = (name: string) => [...document.querySelectorAll('input')].find((input) => input.getAttribute('aria-label') === `Sessions before "Show more": ${name}`);
  expect([field('All projects')?.value, field('Selected project')?.value]).toEqual(['15', '15']);
  const fewer = field('All projects')?.parentElement?.querySelector('button');
  await act(async () => fewer?.click());
  expect(useSessionDisplayStore.getState()).toMatchObject({ sessionBatchSize: 14, projectSessionBatchSize: 15 });
});

test('with all pages hidden before, turning one on shows only that one', () => {
  useSessionDisplayStore.setState({ hiddenSections: ['pages'], hiddenPages: [] });
  setSwitcherPageShown('archive', true, ['source-board', 'archive', 'stats']);
  expect(useSessionDisplayStore.getState()).toMatchObject({ hiddenSections: [], hiddenPages: ['source-board', 'stats'] });
});
