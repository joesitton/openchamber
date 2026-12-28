import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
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
// happy-dom lays nothing out; the row needs a width to show icons.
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
const { SidebarSectionsManager } = await import('../sections/SidebarSectionsManager');
const { closeSectionsManager, openSectionsManager } = await import('../sections/sectionActions');
const { useProjectSwitcherStore } = await import('./projectSwitcherState');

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
  const files = <div data-files="" />;
  await render(<SessionSidebar isVisible={false} filesView={files} showsFiles />);
  const icons = () => [...document.querySelectorAll<HTMLButtonElement>('button[aria-label="two"]')].filter((button) => !button.closest('.invisible'));
  expect(icons()).toHaveLength(1);
  await act(async () => icons()[0]!.click());
  expect(useProjectSwitcherStore.getState().filesProjectId).toBe('two');
  expect(icons()[0]!.getAttribute('aria-pressed')).toBe('true');

  await render(<SessionSidebar filesView={files} showsFiles={false} />);
  expect(icons()).toHaveLength(1);
});

test('Customize sections leaves out what the switcher hides and says so', async () => {
  useSessionDisplayStore.setState({ keepPinnedInPlace: true });
  const anchor = React.createRef<HTMLElement>();
  openSectionsManager();
  await render(<SidebarSectionsManager anchor={anchor} trigger={anchor} pages />);
  const text = () => document.body.textContent ?? '';
  expect(text()).toContain('hidden while the project switcher is on');
  expect(document.querySelector('[aria-label="Show In work"]')).toBeNull();
  expect(text()).not.toContain('Also in projects');

  await act(async () => useSessionDisplayStore.getState().setProjectSwitcher('off'));
  expect(text()).not.toContain('hidden while the project switcher is on');
  expect(text()).toContain('Also in projects');
});
