import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { MobileFullscreenSurface } from '@/apps/MobileFullscreenSurface';
import { MobileOverlayPanel } from '@/components/ui/MobileOverlayPanel';
import { I18nProvider } from '@/lib/i18n';

let testWindow: Window;
let root: Root;
let previousGlobals: Map<string, PropertyDescriptor | undefined>;
let reducedMotion: boolean;
let played: Array<{ keyframes: Keyframe[]; finish: () => void }>;

beforeEach(() => {
  testWindow = new Window({ url: 'http://localhost' });
  reducedMotion = false;
  played = [];
  // happy-dom ends animations on a real timer; here each test ends them.
  Object.assign(testWindow.HTMLElement.prototype, {
    animate(keyframes: Keyframe[]) {
      const finished = new Promise<void>((resolve) => { played.push({ keyframes, finish: resolve }); });
      return { finished, cancel() {} };
    },
    getAnimations: () => [],
  });
  Object.assign(testWindow, { matchMedia: () => ({ matches: reducedMotion, addEventListener() {}, removeEventListener() {} }) });
  const globals = {
    window: testWindow,
    document: testWindow.document,
    Event: testWindow.Event,
    CustomEvent: testWindow.CustomEvent,
    KeyboardEvent: testWindow.KeyboardEvent,
    navigator: testWindow.navigator,
    HTMLElement: testWindow.HTMLElement,
    Element: testWindow.Element,
    Node: testWindow.Node,
    getComputedStyle: testWindow.getComputedStyle.bind(testWindow),
    requestAnimationFrame: testWindow.requestAnimationFrame.bind(testWindow),
    cancelAnimationFrame: testWindow.cancelAnimationFrame.bind(testWindow),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  previousGlobals = new Map(
    Object.keys(globals).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  Object.assign(globalThis, globals);
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  testWindow.close();
  for (const [name, descriptor] of previousGlobals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

const draw = (node: React.ReactNode) => act(async () => root.render(<I18nProvider>{node}</I18nProvider>));
const surface = () => document.querySelector<HTMLElement>('[aria-label="Probe"]');
const openDialogs = () => document.querySelectorAll('[role="dialog"]').length;

const sheet = (open: boolean) => <MobileOverlayPanel open={open} title="Probe" onClose={() => {}}><p>Row</p></MobileOverlayPanel>;
const page = (open: boolean) => <MobileFullscreenSurface open={open} ariaLabel="Probe" title="Page" onClose={() => {}}><p>Row</p></MobileFullscreenSurface>;

for (const [name, element] of [['sheet', sheet], ['full-screen page', page]] as const) {
  describe(`closing a phone ${name}`, () => {
    for (const [way, closed] of [['its open prop', element(false)], ['a caller that stops drawing it', null]] as const) {
      test(`through ${way} slides it away without holding the screen`, async () => {
        await draw(element(true));
        expect(openDialogs()).toBe(1);

        await draw(closed);
        const leaving = surface();
        expect(leaving?.inert).toBe(true);
        expect(openDialogs()).toBe(0);
        expect(played.length).toBeGreaterThan(0);

        await act(async () => played.forEach(({ finish }) => finish()));
        expect(surface()).toBeNull();
      });
    }

    test('and opening it again at once leaves one open, over the one that is leaving', async () => {
      await draw(element(true));
      await draw(element(false));
      await draw(element(true));
      expect(openDialogs()).toBe(1);
      await act(async () => played.forEach(({ finish }) => finish()));
      expect(document.querySelectorAll('[aria-label="Probe"]').length).toBe(1);
    });

    test('keeps it over the surface it was opened on and under one opened in its place', async () => {
      const root = name === 'sheet' ? 'mobile-overlay-root' : 'mobile-surface-root';
      const order = () => [...document.querySelectorAll(`#${root} > *`)].map((child) => child.getAttribute('aria-label'));
      const other = (label: string) => (name === 'sheet'
        ? <MobileOverlayPanel key={label} open title={label} onClose={() => {}}><p>Row</p></MobileOverlayPanel>
        : <MobileFullscreenSurface key={label} open ariaLabel={label} title={label} onClose={() => {}}><p>Row</p></MobileFullscreenSurface>);
      await draw([other('Under')]);
      await draw([other('Under'), <React.Fragment key="probe">{element(true)}</React.Fragment>]);
      expect(order()).toEqual(['Under', 'Probe']);
      await draw([other('Under')]);
      expect(order()).toEqual(['Under', 'Probe']);
      await draw([other('Under'), other('Next')]);
      expect(order()).toEqual(['Under', 'Probe', 'Next']);
      await act(async () => played.forEach(({ finish }) => finish()));
      expect(order()).toEqual(['Under', 'Next']);
    });

    test('removes it at once under reduced motion', async () => {
      reducedMotion = true;
      await draw(element(true));
      await draw(element(false));
      expect(surface()).toBeNull();
      expect(played).toEqual([]);
    });
  });
}
