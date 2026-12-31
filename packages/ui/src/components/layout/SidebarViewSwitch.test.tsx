import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { I18nProvider } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useGlobalBlockingRequestsStore, type PendingBlockingRequests } from '@/sync/global-blocking-requests';
import { SidebarViewSwitch } from './SidebarViewSwitch';

let browser: Window;
let root: Root;
const descriptors = new Map<string, PropertyDescriptor | undefined>();
const ui = useUIStore.getState();
const sessions = useGlobalSessionsStore.getState();
const blocking = useGlobalBlockingRequestsStore.getState();

beforeEach(async () => {
  browser = new Window({ url: 'http://localhost' });
  for (const [key, value] of Object.entries({
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    Element: browser.Element,
    HTMLElement: browser.HTMLElement,
    MutationObserver: browser.MutationObserver,
    ResizeObserver: browser.ResizeObserver,
    requestAnimationFrame: browser.requestAnimationFrame.bind(browser),
    cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
    getComputedStyle: browser.getComputedStyle.bind(browser),
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true });
  }
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  useUIStore.setState({ sidebarView: 'sessions' });
  await act(async () => root.render(<I18nProvider><TooltipProvider><SidebarViewSwitch /></TooltipProvider></I18nProvider>));
});
afterEach(async () => {
  await act(async () => root.unmount());
  useUIStore.setState(ui, true);
  useGlobalSessionsStore.setState(sessions, true);
  useGlobalBlockingRequestsStore.setState(blocking, true);
  await browser.happyDOM.close();
  for (const [key, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

const buttons = () => [...document.querySelectorAll('button')];
const [SESSIONS, FILES] = [0, 1];

const finishUnread = () => {
  // SAFETY: the unread check reads only these fields.
  const session = { id: 'a', directory: '/repo', time: { created: 1, updated: 2, idle: 2 } } as Session;
  useGlobalSessionsStore.setState({ entityById: new Map([['a', session]]) });
};
const question: PendingBlockingRequests = { directory: '/repo', permissions: [], forms: [{ id: 'f', sessionID: 'a', title: 'Pick one' }], pages: [] };
const permission: PendingBlockingRequests = { directory: '/repo', permissions: [{ id: 'p', sessionID: 'b', action: 'bash', resources: ['ls'] }], forms: [], pages: [] };
const askUser = () => useGlobalBlockingRequestsStore.setState({ bySession: new Map([['a', question]]) });
const sessionsMark = () => buttons()[SESSIONS].querySelector('use[href^="#oc-status-"]')?.getAttribute('href');

test('a click switches the view and the pressed button follows', async () => {
  expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  await act(async () => buttons()[FILES].click());
  expect(useUIStore.getState().sidebarView).toBe('files');
  expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
});

test('while files show, Sessions says what the hidden list would, a waiting session first', async () => {
  await act(async () => { finishUnread(); });
  expect(buttons()[SESSIONS].textContent).toBe('Sessions');

  await act(async () => useUIStore.getState().setSidebarView('files'));
  expect(buttons()[SESSIONS].textContent).toContain('unread updates');

  await act(async () => { askUser(); });
  expect(buttons()[SESSIONS].textContent).toContain('waiting for you');
  expect(buttons()[SESSIONS].textContent).not.toContain('unread updates');
});

test('the Sessions mark is the shield once any session waits for a permission, as on its tab', async () => {
  await act(async () => { useUIStore.getState().setSidebarView('files'); finishUnread(); });
  expect(sessionsMark()).toBe('#oc-status-unread');
  await act(async () => { askUser(); });
  expect(sessionsMark()).toBe('#oc-status-question');
  await act(async () => useGlobalBlockingRequestsStore.setState({ bySession: new Map([['b', permission], ['a', question]]) }));
  expect(sessionsMark()).toBe('#oc-status-permission');
});
