import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { useWorkStatusEnabled } from '@/components/chat/work-status/useWorkStatusEnabled';
import { I18nProvider } from '@/lib/i18n';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

let win: Window;
let root: Root;
let container: HTMLElement;
let restore: () => void;
let cardEnabled = false;

const CardProbe: React.FC = () => {
  cardEnabled = useWorkStatusEnabled();
  return null;
};

beforeEach(async () => {
  win = new Window({ url: 'http://localhost' });
  const values = {
    window: win, document: win.document, navigator: win.navigator,
    Node: win.Node, Element: win.Element, HTMLElement: win.HTMLElement,
    HTMLIFrameElement: win.HTMLIFrameElement, localStorage: win.localStorage,
    getComputedStyle: win.getComputedStyle.bind(win), ResizeObserver: win.ResizeObserver,
    requestAnimationFrame: win.requestAnimationFrame.bind(win),
    cancelAnimationFrame: win.cancelAnimationFrame.bind(win), IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.keys(values).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  for (const [name, value] of Object.entries(values)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const ui = useUIStore.getState();
  const session = useSessionUIStore.getState();
  restore = () => {
    useUIStore.setState(ui, true);
    useSessionUIStore.setState(session, true);
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  };
  useUIStore.setState({ workStatusPanelEnabled: true, workStatusPanelFits: true, workStatusOverlayOpen: false });
  const { HeaderWorkStatusButton } = await import('./HeaderWorkStatusButton');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<I18nProvider><HeaderWorkStatusButton available /><CardProbe /></I18nProvider>));
});

afterEach(async () => {
  await act(async () => root.unmount());
  restore();
  await win.happyDOM.close();
});

const button = () => container.querySelector<HTMLButtonElement>('[data-work-status-toggle]');
const click = () => act(async () => button()?.click());
const pressed = () => button()?.getAttribute('aria-pressed');
const openDraft = (draftId: number) => act(async () => useSessionUIStore.setState((state) => ({
  newSessionDraft: { ...state.newSessionDraft, open: true, draftId },
})));
const sendDraft = () => act(async () => useSessionUIStore.setState((state) => ({
  newSessionDraft: { ...state.newSessionDraft, open: false },
})));

test('a new session starts without the card, which returns once the draft is sent', async () => {
  expect([pressed(), cardEnabled]).toEqual(['true', true]);
  await openDraft(1);
  expect([pressed(), cardEnabled]).toEqual(['false', false]);
  await sendDraft();
  expect([pressed(), cardEnabled]).toEqual(['true', true]);
});

test('the button opens the card for that draft only, and closing it there keeps the preference', async () => {
  await openDraft(1);
  await click();
  expect([pressed(), cardEnabled]).toEqual(['true', true]);
  await openDraft(2);
  expect([pressed(), cardEnabled]).toEqual(['false', false]);
  await click();
  await click();
  expect([pressed(), cardEnabled]).toEqual(['false', false]);
  expect(useUIStore.getState().workStatusPanelEnabled).toBe(true);
});

test('a card switched off stays off after sending, unless it was opened on the draft', async () => {
  await click();
  await openDraft(1);
  await sendDraft();
  expect(cardEnabled).toBe(false);
  await openDraft(2);
  await click();
  await sendDraft();
  expect(cardEnabled).toBe(true);
});

test('in a narrow window the button opens and closes the overlay on a draft', async () => {
  useUIStore.setState({ workStatusPanelFits: false });
  await openDraft(1);
  await click();
  expect([pressed(), cardEnabled, useUIStore.getState().workStatusOverlayOpen]).toEqual(['true', true, true]);
  await click();
  expect([pressed(), useUIStore.getState().workStatusOverlayOpen]).toEqual(['false', false]);
});
