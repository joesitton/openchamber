import { expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Window } from 'happy-dom';

const browser = new Window({ url: 'http://localhost' });
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, navigator: browser.navigator, localStorage: browser.localStorage,
  HTMLElement: browser.HTMLElement, Element: browser.Element, Node: browser.Node, Event: browser.Event, CustomEvent: browser.CustomEvent, IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, key, { value, configurable: true });
globalThis.fetch = Object.assign(async () => Response.json({ data: [] }), { preconnect: () => undefined });

const { useBackgroundShellsStore } = await import('@/sync/background-shells');
const { noteSessionChildEvent } = await import('@/sync/session-children-window');
const { useSessionSignals } = await import('./useSessionSignals');

test('background work of a subagent whose record is not loaded counts for its parent once the link is known', async () => {
  useBackgroundShellsStore.setState({ sessionIds: new Set(['ses_child']) });
  let seen: ReturnType<typeof useSessionSignals>['activityByRoot'] = new Map();
  const Probe: React.FC = () => {
    seen = useSessionSignals().activityByRoot;
    return null;
  };
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<Probe />));
  expect(seen.has('ses_parent')).toBe(false);
  await act(async () => noteSessionChildEvent({
    type: 'session.created',
    properties: { info: {
      id: 'ses_child', parentID: 'ses_parent', projectID: 'p', directory: '/repo', title: 'Child', cost: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, time: { created: 1, updated: 1 },
    } },
  }));
  expect(seen.get('ses_parent')).toBe('shell');
  await act(async () => root.unmount());
});
