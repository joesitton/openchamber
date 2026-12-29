import { afterEach, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import type { GuestMessage, HostMessage } from '@openchamber/sdk';
import { hostMessageSchema } from '@openchamber/sdk/schemas';

import { ThemeSystemContext, type ThemeContextValue } from '@/contexts/theme-system-context';
import type { InstalledGuest } from '@/lib/guests/types';
import { useGuestsStore } from '@/lib/guests/store';
import { useGuestOauthStore } from '@/lib/guests/oauth-store';
import { I18nProvider } from '@/lib/i18n';
import { adoptRelayTunnel } from '@/lib/relay/runtime-tunnel';
import { switchRuntimeEndpoint } from '@/lib/runtime-switch';
import { getDefaultTheme } from '@/lib/theme/themes';
import { useConfigStore } from '@/stores/useConfigStore';
import { SyncProvider } from '@/sync/sync-context';
import { PluginPane } from './PluginPane';

const runtimeKey = 'server:menu-fixture';
const envelope = { channel: 'openchamber.sdk', v: 1 } as const;
const guest: InstalledGuest = {
  id: 'menu-fixture', name: 'Menu fixture', icon: 'window', statusEntry: 'status.html',
  capabilities: { requested: [], granted: [] },
  settings: [{ title: 'View', fields: [{ id: 'view', type: 'text', label: 'View' }] }],
};

let dom: Window;
let root: Root;
let grants: number;
let settingsReads: number;
let holdServer: boolean;
let failServer: boolean;
let transport: ReturnType<typeof useConfigStore.getState>['settingsMessageStreamTransport'];
const windows: Window[] = [];
const originals = new Map<string, PropertyDescriptor | undefined>();
let restoreFetch = () => {};

const answer = (input: string | URL | Request): Response | Promise<Response> => {
  const path = new URL(input instanceof Request ? input.url : String(input), dom.location.href).pathname;
  const extension = path.endsWith('/frame-grant') || path.endsWith('/oauth/status');
  if (path.endsWith('/frame-grant')) grants += 1;
  if (path.endsWith('/oauth/status')) settingsReads += 1;
  if (extension && holdServer) return new Promise(() => {});
  if (extension && failServer) return new Response('', { status: 503 });
  if (path.endsWith('/frame-grant')) return Response.json({ grant: `grant-${grants}`, expiresAt: Date.now() + 60_000 });
  if (path.endsWith('/oauth/status')) return Response.json({ connected: false, account: '', hasClient: false, settings: { view: 'list' } });
  if (path.endsWith('/event') || path.endsWith('/events')) return new Response(new ReadableStream(), { headers: { 'content-type': 'text/event-stream' } });
  if (path === '/api/guests/menu-fixture/status.html') return new Response('<!doctype html><p>Relayed menu page</p>', { headers: { 'content-type': 'text/html' } });
  if (path === '/api/session-warming') return Response.json({ revision: 0, enabled: false, minutes: 60, sessions: [] });
  if (path.endsWith('/session/active')) return Response.json({});
  return Response.json({ data: [] });
};

/** Gives an iframe the document a browser would load in it, and returns how that document talks to the host. */
const connect = (frame: HTMLIFrameElement) => {
  const inside = new Window();
  windows.push(inside);
  const heard: HostMessage[] = [];
  spyOn(inside, 'postMessage').mockImplementation((data) => { heard.push(hostMessageSchema.parse(data)); });
  Object.defineProperty(frame, 'contentWindow', { configurable: true, value: inside });
  const source = frame.contentWindow;
  const send = async (message: GuestMessage) => { await act(async () => { window.dispatchEvent(new MessageEvent('message', { source, data: message })); }); };
  return { heard, send };
};

const overlay = () => document.querySelector<HTMLElement>('#guest-popover-overlay');
const menuFrame = () => {
  const frame = overlay()?.querySelector('iframe');
  if (!frame) throw new Error('The menu has no page');
  return frame;
};
const loaded = async (frame: HTMLIFrameElement) => { await act(async () => { frame.dispatchEvent(new Event('load')); }); };
const pass = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
/** What the user sees: nothing, a menu, or the box's own words. */
const seen = (): string => {
  const box = overlay();
  if (!box || box.style.opacity === '0') return 'nothing';
  return box.textContent?.trim() || 'menu';
};

const openMenu = async (owner: ReturnType<typeof connect>, id = 'menu-1') => {
  document.querySelector<HTMLElement>('iframe[title="Menu fixture"]')?.focus();
  await owner.send({ ...envelope, id: `open-${id}`, type: 'popover-open', payload: { id, anchor: { x: 10, y: 10, width: 20, height: 20 }, width: 220, height: 200, focus: true, data: { menu: 'context' } } });
  expect(owner.heard.find((message) => message.type === 'result' && message.id === `open-${id}`)).toMatchObject({ ok: true });
};

const mountOwner = async () => {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const theme = getDefaultTheme(false);
  const themeContext: ThemeContextValue = {
    currentTheme: theme, availableThemes: [theme], customThemeIds: [], setTheme: () => {}, customThemesLoading: false,
    reloadCustomThemes: async () => {}, importTheme: async () => theme, deleteImportedTheme: async () => {},
    themeMode: 'light', setThemeMode: () => {},
    lightThemeId: theme.metadata.id, darkThemeId: theme.metadata.id, setLightThemePreference: () => {}, setDarkThemePreference: () => {},
  };
  const sdk = OpenCode.make({ baseUrl: 'http://direct.test', fetch: async (input) => answer(input) });
  await act(async () => {
    root.render(
      <I18nProvider><ThemeSystemContext.Provider value={themeContext}>
        <SyncProvider sdk={sdk} directory="/visible"><PluginPane mode="plugin:menu-fixture" surface="status" /></SyncProvider>
      </ThemeSystemContext.Provider></I18nProvider>,
    );
  });
  const frame = container.querySelector('iframe');
  if (!frame) throw new Error('The extension did not mount');
  const rect = { x: 0, y: 0, left: 0, top: 0, width: 400, height: 400, right: 400, bottom: 400, toJSON: () => ({}) };
  Object.defineProperties(frame, {
    getBoundingClientRect: { configurable: true, value: () => rect },
    clientWidth: { configurable: true, value: 400 },
    clientHeight: { configurable: true, value: 400 },
  });
  const owner = connect(frame);
  await owner.send({ ...envelope, type: 'hello' });
  return owner;
};

beforeEach(() => {
  dom = new Window({ url: 'http://guest.test', settings: { disableIframePageLoading: true } });
  for (const [key, value] of Object.entries({
    window: dom, document: dom.document, navigator: dom.navigator, localStorage: dom.localStorage,
    DOMParser: dom.DOMParser, Element: dom.Element, HTMLElement: dom.HTMLElement, Node: dom.Node, Event: dom.Event, MutationObserver: dom.MutationObserver,
    getComputedStyle: dom.getComputedStyle.bind(dom), CustomEvent: dom.CustomEvent, MessageEvent: dom.MessageEvent,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  grants = 0;
  settingsReads = 0;
  holdServer = false;
  failServer = false;
  transport = useConfigStore.getState().settingsMessageStreamTransport;
  const fetch = spyOn(globalThis, 'fetch').mockImplementation(async (input) => answer(input));
  restoreFetch = () => fetch.mockRestore();
  useConfigStore.setState({ settingsMessageStreamTransport: 'sse' });
  switchRuntimeEndpoint({ apiBaseUrl: 'http://direct.test', runtimeKey });
  useGuestsStore.getState().resetForRuntimeSwitch(runtimeKey);
  useGuestsStore.getState().replaceCatalog([guest], runtimeKey);
});

afterEach(async () => {
  jest.useRealTimers();
  await act(async () => { root.unmount(); });
  switchRuntimeEndpoint({ apiBaseUrl: '', runtimeKey: 'url:default' });
  useGuestsStore.getState().resetForRuntimeSwitch('url:default');
  useGuestOauthStore.getState().resetForRuntimeSwitch();
  useConfigStore.setState({ settingsMessageStreamTransport: transport });
  restoreFetch();
  for (const inside of windows.splice(0)) await inside.happyDOM.close();
  await dom.happyDOM.close();
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
  originals.clear();
});

test('a menu loads its page without asking the server, and shows once it has drawn', async () => {
  const owner = await mountOwner();
  const before = { grants, settingsReads };
  holdServer = true;
  jest.useFakeTimers();
  await openMenu(owner);

  // The page is on its way at once; the box waits for it unseen, never as "Loading...".
  const menu = connect(menuFrame());
  expect(overlay()?.textContent).toBe('');
  expect(seen()).toBe('nothing');
  expect({ grants, settingsReads }).toEqual(before);

  await menu.send({ ...envelope, type: 'hello' });
  expect(menu.heard.find((message) => message.type === 'ready')).toMatchObject({
    payload: { surface: 'popover', settings: { view: 'list' }, popover: { id: 'menu-1', data: { menu: 'context' } } },
  });
  await pass(100);
  expect(seen()).toBe('menu');
});

test('a slow menu says it is loading, at its own size, until it has drawn', async () => {
  const owner = await mountOwner();
  jest.useFakeTimers();
  await openMenu(owner);
  const size = () => [overlay()?.style.width, overlay()?.style.height];
  const asked = size();
  await pass(149);
  expect(seen()).toBe('nothing');
  await pass(1);
  expect(seen()).toBe('Loading...');
  expect(size()).toEqual(asked);

  const frame = menuFrame();
  await connect(frame).send({ ...envelope, type: 'hello' });
  await pass(100);
  expect(seen()).toBe('menu');
  expect(size()).toEqual(asked);
  expect(menuFrame()).toBe(frame);
});

test('a menu whose page answers just in time never flashes that it is loading', async () => {
  const owner = await mountOwner();
  jest.useFakeTimers();
  await openMenu(owner);
  await pass(140);
  await connect(menuFrame()).send({ ...envelope, type: 'hello' });
  await pass(20);
  expect(seen()).toBe('nothing');
  await pass(60);
  expect(seen()).toBe('menu');
});

test('an address the server has forgotten is replaced once, and the menu still opens', async () => {
  const owner = await mountOwner();
  const before = grants;
  jest.useFakeTimers();
  await openMenu(owner);
  const refused = menuFrame();
  await loaded(refused);
  await pass(1_000);
  expect(grants).toBe(before + 1);
  const frame = menuFrame();
  expect(frame).not.toBe(refused);
  expect(frame.getAttribute('srcdoc')).toContain(`grant-${grants}`);
  await connect(frame).send({ ...envelope, type: 'hello' });
  await pass(100);
  expect(seen()).toBe('menu');

  await openMenu(owner, 'menu-2');
  expect(menuFrame().getAttribute('srcdoc')).toContain(`grant-${grants}`);
  expect(grants).toBe(before + 1);
});

test('a menu never loads from an address of a connection the app has left', async () => {
  const owner = await mountOwner();
  const before = grants;
  switchRuntimeEndpoint({ apiBaseUrl: 'http://moved.test', runtimeKey });
  await openMenu(owner);
  expect(grants).toBe(before + 1);
  expect(menuFrame().getAttribute('srcdoc')).toContain(`http://moved.test/api/guest-files/grant-${grants}/`);
});

test('a menu loads over the relay while it is in use, and from the server again once the app is back on it', async () => {
  const owner = await mountOwner();
  const before = grants;
  const relay = { relayUrl: 'wss://relay.test', serverId: 'menu-fixture', hostEncPubJwk: {} };
  await act(async () => {
    adoptRelayTunnel(relay, {
      fetch: async (input) => answer(input),
      openWebSocket() { throw new Error('The menu needs no socket'); },
      getStatus: () => ({ state: 'connected' }),
      subscribeStatus: () => () => undefined,
      retry: () => undefined,
      close: () => undefined,
    });
    switchRuntimeEndpoint({ apiBaseUrl: '', runtimeKey, relay });
  });
  const page = async () => {
    for (let turn = 0; turn < 200 && !overlay()?.querySelector('iframe'); turn += 1) await act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
    return menuFrame().getAttribute('srcdoc') ?? '';
  };
  await openMenu(owner);
  expect(await page()).toContain('Relayed menu page');
  expect(grants).toBe(before);

  await act(async () => { switchRuntimeEndpoint({ apiBaseUrl: 'http://direct.test', runtimeKey }); });
  await openMenu(owner, 'menu-2');
  expect(await page()).toContain('http://direct.test/api/guest-files/grant-');
});

test('a menu that keeps changing its height still shows', async () => {
  const owner = await mountOwner();
  jest.useFakeTimers();
  await openMenu(owner);
  const menu = connect(menuFrame());
  await menu.send({ ...envelope, type: 'hello' });
  for (let frame = 0; frame < 6; frame += 1) {
    await menu.send({ ...envelope, id: `height-${frame}`, type: 'resize', payload: { height: 200 + frame } });
    await pass(16);
  }
  expect(seen()).toBe('menu');
});

test('a menu whose page never answers says so, and Try again loads it with a new address', async () => {
  const owner = await mountOwner();
  const before = grants;
  jest.useFakeTimers();
  await openMenu(owner);
  await loaded(menuFrame());
  await pass(1_000);
  await loaded(menuFrame());
  await pass(9_000);
  expect(grants).toBe(before + 1);
  expect(seen()).toContain('This panel failed to load.');

  // From the button Escape reaches the app; the page that never answered would swallow it.
  expect(document.activeElement).toBe(overlay()?.querySelector('button') ?? null);
  await act(async () => { overlay()?.querySelector('button')?.click(); });
  expect(seen()).toBe('Loading...');
  expect(grants).toBe(before + 2);
  await connect(menuFrame()).send({ ...envelope, type: 'hello' });
  await pass(100);
  expect(seen()).toBe('menu');
});

const openFailedMenu = async () => {
  const owner = await mountOwner();
  jest.useFakeTimers();
  await openMenu(owner);
  await loaded(menuFrame());
  await pass(1_000);
  await loaded(menuFrame());
  await pass(9_000);
  expect(seen()).toContain('This panel failed to load.');
};

test('Try again pressed just as a late menu answers never leaves an empty box', async () => {
  await openFailedMenu();
  await connect(menuFrame()).send({ ...envelope, type: 'hello' });
  await pass(40);
  failServer = true;
  await act(async () => { overlay()?.querySelector('button')?.click(); });
  await pass(100);
  expect(seen()).toContain('This panel failed to load.');
});

test('a menu that arrives after the failure message takes the keyboard back', async () => {
  await openFailedMenu();
  expect(document.activeElement?.tagName).toBe('BUTTON');
  await connect(menuFrame()).send({ ...envelope, type: 'hello' });
  await pass(100);
  expect(seen()).toBe('menu');
  expect(document.activeElement).toBe(menuFrame());
});

test('a menu says it failed as soon as the server refuses a new address', async () => {
  const owner = await mountOwner();
  jest.useFakeTimers();
  await openMenu(owner);
  failServer = true;
  await loaded(menuFrame());
  await pass(1_000);
  expect(seen()).toContain('This panel failed to load.');
});

test('a menu opened over another starts unseen again', async () => {
  const owner = await mountOwner();
  jest.useFakeTimers();
  await openMenu(owner);
  const first = menuFrame();
  await connect(first).send({ ...envelope, type: 'hello' });
  await pass(100);
  expect(seen()).toBe('menu');
  await openMenu(owner, 'menu-2');
  expect(menuFrame()).not.toBe(first);
  expect(seen()).toBe('nothing');
});
