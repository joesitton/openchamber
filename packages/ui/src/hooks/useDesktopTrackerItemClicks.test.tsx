import { expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Window } from 'happy-dom';

const browser = new Window({ url: 'http://localhost' });
Object.defineProperty(browser, '__OPENCHAMBER_ELECTRON__', { value: { runtime: 'electron' } });
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, navigator: browser.navigator, localStorage: browser.localStorage,
  HTMLElement: browser.HTMLElement, Element: browser.Element, Node: browser.Node, Event: browser.Event, CustomEvent: browser.CustomEvent,
  IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, key, { value, configurable: true });

const { useUIStore } = await import('@/stores/useUIStore');
const { readTrackerItemRequest } = await import('@/lib/trackerItemRequests');
const { useDesktopTrackerItemClicks } = await import('./useDesktopTrackerItemClicks');

test('a clicked pull request notification closes Home and asks for the item', async () => {
  const Probe: React.FC = () => {
    useDesktopTrackerItemClicks();
    return null;
  };
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<Probe />));
  useUIStore.setState({ isHomeOpen: true });
  const url = 'https://github.com/openchamber/openchamber/pull/1';
  await act(async () => { window.dispatchEvent(new CustomEvent('openchamber:open-tracker-item', { detail: { url } })); });
  expect(readTrackerItemRequest()?.url).toBe(url);
  expect(useUIStore.getState().isHomeOpen).toBe(false);
  await act(async () => root.unmount());
});
