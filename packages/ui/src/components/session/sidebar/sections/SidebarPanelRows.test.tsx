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

test('each page row says where its page sits, and a press moves it to the top or back', async () => {
  const restoreDom = installDom();
  const { createRoot } = await import('react-dom/client');
  const { I18nProvider } = await import('@/lib/i18n');
  const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
  const { useArrangedSidebarPages } = await import('../pages/useSidebarPages');
  const { PageRows } = await import('./SidebarPanelRows');
  const initialDisplay = useSessionDisplayStore.getState();
  const Rows = () => <PageRows pages={useArrangedSidebarPages(true)} restLabel="Footer" isShown={() => true} setShown={() => {}} />;
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<I18nProvider><Rows /></I18nProvider>));
  const choice = (page: string, label: string) => (
    [...container.querySelectorAll<HTMLButtonElement>(`[role="group"][aria-label="Place of ${page}"] button`)].find((button) => button.textContent === label)!
  );
  try {
    expect(choice('Home', 'Top').getAttribute('aria-pressed')).toBe('true');
    expect(choice('Archive', 'Footer').getAttribute('aria-pressed')).toBe('true');
    await act(async () => { choice('Archive', 'Top').click(); });
    expect(useSessionDisplayStore.getState().topPages).toEqual(['home', 'archive']);
    expect(choice('Archive', 'Top').getAttribute('aria-pressed')).toBe('true');
    await act(async () => { choice('Home', 'Footer').click(); });
    expect(useSessionDisplayStore.getState().topPages).toEqual(['archive']);
  } finally {
    useSessionDisplayStore.setState(initialDisplay);
    await act(async () => root.unmount());
    await restoreDom();
  }
}, 20_000);
