import { plugin } from 'bun';
import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { OpenCode } from '@opencode/client';

plugin({ name: 'vite-worker-url', setup(build) {
  build.onLoad({ filter: /\?worker&url$/ }, () => ({ contents: 'export default "";', loader: 'js' }));
} });

const browser = new Window({ url: 'http://localhost' });
// happy-dom has no compatMode, and KaTeX takes that for quirks mode.
Object.defineProperty(browser.document, 'compatMode', { value: 'CSS1Compat' });
const pending = () => new Promise<Response>(() => undefined);

for (const [key, value] of Object.entries({
  window: browser,
  document: browser.document,
  navigator: browser.navigator,
  localStorage: browser.localStorage,
  Node: browser.Node,
  Element: browser.Element,
  HTMLElement: browser.HTMLElement,
  customElements: browser.customElements,
  Event: browser.Event,
  MouseEvent: browser.MouseEvent,
  PointerEvent: browser.PointerEvent,
  DOMRect: browser.DOMRect,
  CustomEvent: browser.CustomEvent,
  MutationObserver: browser.MutationObserver,
  ResizeObserver: browser.ResizeObserver,
  requestAnimationFrame: browser.requestAnimationFrame.bind(browser),
  cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  getComputedStyle: browser.getComputedStyle.bind(browser),
  fetch: pending,
  IS_REACT_ACT_ENVIRONMENT: true,
})) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

const { createRoot } = await import('react-dom/client');
const { I18nProvider } = await import('@/lib/i18n');
const { SyncProvider } = await import('@/sync/sync-context');
const { TooltipProvider } = await import('@/components/ui/tooltip');
const { ContextMenu, ContextMenuContent, ContextMenuTrigger } = await import('@/components/ui/context-menu');
const { RuntimeAPIProvider } = await import('@/contexts/RuntimeAPIProvider');
const { ThemeSystemProvider } = await import('@/contexts/ThemeSystemContext');
const { createWebAPIs } = await import('../../../../../web/src/api');
const { useUIStore } = await import('@/stores/useUIStore');
const { useDirectoryStore } = await import('@/stores/useDirectoryStore');
const { ContextPanel } = await import('../ContextPanel');
const { ZoneMoveMenuItems } = await import('../ZoneMoveMenuItems');

const DIRECTORY = '/repo';
const store = () => useUIStore.getState();
let host: HTMLElement;
let root: Root;

const shownSize = () => Number(host.querySelector('[data-context-zone="right"]')?.getAttribute('data-zone-size'));
const show = (mode: 'git' | 'terminal') => act(async () => store().openContextPanelTab(DIRECTORY, { mode }));
const dragEdge = async (from: number, to: number, beforeRelease?: () => void) => {
  const edge = host.querySelector('[data-context-zone="right"] [role="separator"]');
  if (!edge) throw new Error('no edge to drag');
  const pointer = (type: string, clientX: number) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, clientX });
  await act(async () => { edge.dispatchEvent(pointer('pointerdown', from)); });
  if (to !== from) await act(async () => { window.dispatchEvent(pointer('pointermove', to)); });
  if (beforeRelease) await act(async () => beforeRelease());
  await act(async () => { window.dispatchEvent(pointer('pointerup', to)); });
};
const menuItems = async () => {
  await act(async () => {
    host.querySelector('[data-menu]')?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  });
  return [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
};

beforeEach(async () => {
  useUIStore.setState({
    contextPanelByDirectory: {}, contextSurfaceZones: {}, contextZoneSizes: { right: 640 }, expandedContextZone: null,
    contextSurfaceSizesRemembered: true, contextSurfaceSizes: { width: {}, height: {} }, layoutAnimations: false,
  });
  useDirectoryStore.setState({ currentDirectory: DIRECTORY });
  store().openContextPanelTab(DIRECTORY, { mode: 'git' });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const sdk = OpenCode.make({ baseUrl: 'http://panel.test', fetch: pending });
  await act(async () => root.render(
    <SyncProvider sdk={sdk} directory={DIRECTORY}>
      <RuntimeAPIProvider apis={createWebAPIs()}>
        <ThemeSystemProvider>
          <I18nProvider>
            <TooltipProvider>
              <ContextPanel zone="right" />
              <ContextMenu>
                <ContextMenuTrigger render={<div data-menu="" />} />
                <ContextMenuContent><ZoneMoveMenuItems mode="git" /></ContextMenuContent>
              </ContextMenu>
            </TooltipProvider>
          </I18nProvider>
        </ThemeSystemProvider>
      </RuntimeAPIProvider>
    </SyncProvider>,
  ));
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

afterAll(async () => {
  await browser.happyDOM.close();
});

test('each panel comes back at the width its edge was dragged to', async () => {
  await dragEdge(500, 600);
  expect(shownSize()).toBe(540);
  await show('terminal');
  expect(shownSize()).toBe(640);
  await dragEdge(500, 400);
  expect(shownSize()).toBe(740);
  await show('git');
  expect(shownSize()).toBe(540);
  expect(store().contextZoneSizes).toEqual({ right: 640 });
});

test('with the setting off a drag moves the edge for every panel', async () => {
  await act(async () => store().setContextSurfaceSizesRemembered(false));
  await dragEdge(500, 600);
  await show('terminal');
  expect(shownSize()).toBe(540);
});

test('a click on the edge gives the panel no size of its own', async () => {
  await dragEdge(500, 500);
  await act(async () => store().setContextZoneSize('right', 700));
  expect(shownSize()).toBe(700);
});

test('a drag whose panel closed before the release leaves the shared size alone', async () => {
  await dragEdge(500, 600, () => store().closeContextPanelTab(DIRECTORY, 'git'));
  expect(store().contextPanelByDirectory[DIRECTORY]?.tabs).toEqual([]);
  expect(store().contextZoneSizes).toEqual({ right: 640 });
  expect(store().contextSurfaceSizes).toEqual({ width: {}, height: {} });
});

test('the menu resets a width the panel has of its own, and offers nothing without one', async () => {
  const labels = (items: HTMLElement[]) => items.map((item) => item.textContent?.trim());
  await dragEdge(500, 600);
  const items = await menuItems();
  expect(labels(items)).toContain('Reset width');
  await act(async () => { items.find((item) => item.textContent?.trim() === 'Reset width')?.click(); });
  expect(shownSize()).toBe(640);
  expect(labels(await menuItems())).not.toContain('Reset width');
});
