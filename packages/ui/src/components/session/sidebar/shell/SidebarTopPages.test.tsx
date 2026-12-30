import React, { act } from 'react';
import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';

// Base UI reads the DOM globals when it loads, so the DOM goes in before the
// components are imported.
const installDom = () => {
  const dom = new Window({ url: 'http://localhost' });
  const originals = new Map<string, PropertyDescriptor | undefined>();
  for (const [name, value] of Object.entries({
    window: dom, document: dom.document, CustomEvent: dom.CustomEvent, navigator: dom.navigator, localStorage: dom.localStorage,
    Element: dom.Element, HTMLElement: dom.HTMLElement, Node: dom.Node,
    Event: dom.Event, MouseEvent: dom.MouseEvent, KeyboardEvent: dom.KeyboardEvent,
    ResizeObserver: dom.ResizeObserver, getComputedStyle: dom.getComputedStyle.bind(dom),
    requestAnimationFrame: dom.requestAnimationFrame.bind(dom), cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  return async () => {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
    await dom.happyDOM.close();
  };
};

test('a page moved to the top shows as a row under Home, and Home moved to the footer leaves the top', async () => {
  const restoreDom = installDom();
  const { createRoot } = await import('react-dom/client');
  const { I18nProvider } = await import('@/lib/i18n');
  const { TooltipProvider } = await import('@/components/ui/tooltip');
  const { useUIStore } = await import('@/stores/useUIStore');
  const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
  const { useSidebarPages } = await import('../pages/useSidebarPages');
  const { SidebarTopPages } = await import('./SidebarTopPages');
  const initial = useUIStore.getState();
  const initialDisplay = useSessionDisplayStore.getState();
  const Footer = () => <footer>{useSidebarPages(true).map((page) => page.label).join()}</footer>;
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<I18nProvider><TooltipProvider><SidebarTopPages enabled ofSwitcherProject={false} /><Footer /></TooltipProvider></I18nProvider>));
  const top = () => [...container.querySelectorAll<HTMLButtonElement>('button')].map((row) => row.textContent);
  const footer = () => container.querySelector('footer')?.textContent ?? '';
  try {
    expect(top()).toEqual(['Home']);
    expect(footer()).toContain('Archive');
    expect(footer()).not.toContain('Home');
    await act(async () => useSessionDisplayStore.getState().setTopPages(['home', 'archive']));
    expect(top()).toEqual(['Home', 'Archive']);
    expect(footer()).not.toContain('Archive');
    await act(async () => { container.querySelectorAll<HTMLButtonElement>('button')[1].click(); });
    expect(useUIStore.getState().isArchivePageOpen).toBe(true);
    await act(async () => useSessionDisplayStore.getState().setTopPages(['archive']));
    expect(top()).toEqual(['Archive']);
    expect(footer()).toContain('Home');
    await act(async () => useSessionDisplayStore.getState().setHiddenPages(['archive']));
    expect(top()).toEqual([]);
  } finally {
    useUIStore.setState(initial);
    useSessionDisplayStore.setState(initialDisplay);
    await act(async () => root.unmount());
    await restoreDom();
  }
});

test('the Home row opens Home, shows it as open, closes it on the next press, and counts the sessions that need you', async () => {
  const restoreDom = installDom();
  const { createRoot } = await import('react-dom/client');
  const { I18nProvider } = await import('@/lib/i18n');
  const { TooltipProvider } = await import('@/components/ui/tooltip');
  const { useUIStore } = await import('@/stores/useUIStore');
  const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
  const { useGlobalBlockingRequestsStore } = await import('@/sync/global-blocking-requests');
  const { SidebarTopPages } = await import('./SidebarTopPages');
  const initial = useUIStore.getState();
  const initialSessions = useGlobalSessionsStore.getState();
  const initialBlocking = useGlobalBlockingRequestsStore.getState();
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<I18nProvider><TooltipProvider><SidebarTopPages enabled ofSwitcherProject={false} /></TooltipProvider></I18nProvider>));
  const row = () => container.querySelector<HTMLButtonElement>('button')!;
  try {
    expect(row().textContent).toBe('Home');
    await act(async () => { row().click(); });
    expect(useUIStore.getState().isHomeOpen).toBe(true);
    expect(row().getAttribute('aria-pressed')).toBe('true');
    await act(async () => { row().click(); });
    expect(useUIStore.getState().isHomeOpen).toBe(false);

    const now = Date.now();
    const session = {
      id: 'ses_asks', title: 'Asks', directory: '/repo', projectID: 'p', cost: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, time: { created: now, updated: now },
    };
    await act(async () => {
      useGlobalSessionsStore.setState({ activeSessions: [session], entityById: new Map([[session.id, session]]) });
      useGlobalBlockingRequestsStore.setState({ bySession: new Map([[session.id, { directory: '/repo', permissions: [], forms: [], pages: [{ id: 'page', sessionID: session.id, title: 'Pick one' }] }]]) });
    });
    expect(row().textContent).toBe('Home1 needs you');
  } finally {
    useUIStore.setState(initial);
    useGlobalSessionsStore.setState(initialSessions);
    useGlobalBlockingRequestsStore.setState(initialBlocking);
    await act(async () => root.unmount());
    await restoreDom();
  }
});
