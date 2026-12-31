import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import type { ShellEnd } from '@/lib/opencode/background-shell';
import type { SyncEvent } from '@/lib/opencode/events';
import type { Session } from '@/lib/opencode/model';

const GLOBALS = ['window', 'document', 'navigator', 'localStorage', 'HTMLElement', 'Element', 'Node', 'ShadowRoot', 'MutationObserver', 'ResizeObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'PointerEvent', 'MouseEvent', 'KeyboardEvent', 'Event', 'CSS'] as const;
const descriptors = new Map<string, PropertyDescriptor | undefined>([['Worker', Object.getOwnPropertyDescriptor(globalThis, 'Worker')]]);
let win: Window;
let now = 0;
let clock: ReturnType<typeof spyOn>;
let hops: unknown[][] = [];
const frames = new Map<number, () => void>();
let lastFrame = 0;
let root: Root;
let fetchSpy: ReturnType<typeof spyOn>;
let modules: Awaited<ReturnType<typeof load>>;

const load = async () => ({
  ...await import('react-dom/client'),
  ...await import('@/lib/i18n'),
  ...await import('@/lib/opencode/client'),
  ...await import('@/stores/useGlobalSessionsStore'),
  ...await import('@/sync/background-shells'),
  ...await import('./BackgroundLaptops'),
  ...await import('./useLaptops'),
  ...await import('@/hooks/useLaptopThrow'),
});

class IdleWorker {
  addEventListener() { return undefined; }
  postMessage() { return undefined; }
}

const session = (id: string, parentID?: string): Session => ({
  id, parentID, projectID: 'project', directory: '/repo', title: id, cost: 0, time: { created: 1, updated: 1 },
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
});

let hands: ReturnType<typeof modules.useLaptopThrow>;
const Laptops = ({ id, limit }: { id: string; limit: number }) => {
  const laptops = modules.useLaptops(id, limit);
  hands = modules.useLaptopThrow([...laptops.shown, ...laptops.hidden], id, 'ghost');
  return (
    <div data-own-pets="">
      <span data-pet-id={id} data-throws={hands.act ?? undefined} />
      <modules.BackgroundLaptops key={id} {...laptops} session={{ id, directory: '/repo' }} chat={null} size={40} front={limit} kind="ghost" released={hands.released} />
    </div>
  );
};
const petThrows = () => document.querySelector<HTMLElement>('[data-pet-id]')?.dataset.throws;
const flying = () => document.querySelectorAll('.oc-laptop-moving').length;
const throwIt = async () => {
  await act(async () => hands.onThrow('letsGo'));
  await later(1_400);
  await act(async () => hands.onThrow('over'));
};
const show = (id = 'lead', limit = 3) => act(async () => root.render(<modules.I18nProvider><Laptops id={id} limit={limit} /></modules.I18nProvider>));
const send = (...events: SyncEvent[]) => act(async () => modules.applyBackgroundShellEvents('/repo', events));
const start = (id: string, sessionID = 'lead') => send(
  { type: 'shell.started', properties: { shell: { id, sessionID, command: `run ${id}`, file: `/tmp/${id}`, startedAt: Date.now() } } },
  { type: 'message.tool.transition', properties: { sessionID, messageID: 'm', partID: id, transition: { kind: 'success', output: '', metadata: { status: 'running', shellID: id }, executed: true, end: 1 } } },
);
const finish = (shellID: string, end: ShellEnd) => send({ type: 'shell.ended', properties: { shellID, end, endedAt: Date.now() } });
const exited = (exit: number): ShellEnd => ({ kind: 'exited', status: 'exited', exit });
const FRAME_MS = 16;
const later = async (milliseconds: number) => {
  for (const end = now + milliseconds; now < end;) {
    const step = Math.min(FRAME_MS, end - now);
    now += step;
    await act(async () => {
      jest.advanceTimersByTime(step);
      const due = [...frames.values()];
      frames.clear();
      for (const run of due) run();
    });
  }
};
const laptops = () => [...document.querySelectorAll<HTMLElement>('[data-laptop]:not([data-tucked])')];
const tucked = () => [...document.querySelectorAll<HTMLElement>('[data-laptop][data-tucked]')];
const away = () => laptops().map((laptop) => laptop.dataset.away === '');
const shown = () => laptops().map((laptop) => [laptop.getAttribute('aria-label')?.split(',')[0], laptop.dataset.laptop]);
const button = (label: string) => [...document.querySelectorAll('button')].find((candidate) => candidate.getAttribute('aria-label') === label);

beforeAll(async () => {
  win = new Window({ url: 'http://localhost/' });
  for (const name of GLOBALS) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    const value = name === 'window' ? win : name === 'getComputedStyle' ? win.getComputedStyle.bind(win) : win[name];
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  Object.defineProperty(globalThis, 'Worker', { value: IdleWorker, configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(win, {
    requestAnimationFrame: (run: () => void) => frames.set(++lastFrame, run) && lastFrame,
    cancelAnimationFrame: (id: number) => frames.delete(id),
  });
  Object.assign(win.HTMLElement.prototype, { getAnimations: () => [], animate: (...call: unknown[]) => { hops.push(call); } });
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
  modules = await load();
});

afterAll(async () => {
  fetchSpy.mockRestore();
  await win.happyDOM.close();
  for (const [name, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

beforeEach(() => {
  modules.resetBackgroundShells();
  modules.useGlobalSessionsStore.setState({ entityById: new Map([session('lead'), session('agent', 'lead'), session('other')].map((entry) => [entry.id, entry])) });
  const host = document.createElement('div');
  document.body.append(host);
  root = modules.createRoot(host);
  jest.useFakeTimers();
  now = 0;
  hops = [];
  clock = spyOn(performance, 'now').mockImplementation(() => now);
});

afterEach(async () => {
  await act(async () => root.unmount());
  await later(2 * FRAME_MS);
  jest.useRealTimers();
  clock.mockRestore();
  document.body.replaceChildren();
});

test('a laptop shows how its command ended, then leaves', async () => {
  await show();
  await start('a');
  await start('b', 'agent');
  await start('elsewhere', 'other');
  expect(shown()).toEqual([['run a', 'running'], ['run b', 'running']]);
  await throwIt();

  await finish('a', exited(0));
  await finish('b', exited(1));
  expect(shown()).toEqual([['run a', 'good'], ['run b', 'bad']]);
  await later(2_500);
  expect(away()).toEqual([false, false]);
  await later(150);
  expect(away()).toEqual([true, true]);
  expect(flying()).toBe(2);
  await later(450);
  expect(shown()).toEqual([]);
  expect(flying()).toBe(2);
  await later(900);
  expect(flying()).toBe(0);
});

test('the pet throws a new command, which stands in the row once it has landed', async () => {
  await show();
  await start('a');
  expect(petThrows()).toBe('toss');
  expect(away()).toEqual([true]);
  expect(flying()).toBe(0);
  await act(async () => hands.onThrow('letsGo'));
  await later(300);
  expect(flying()).toBe(1);
  expect(away()).toEqual([true]);
  await later(600);
  expect(flying()).toBe(0);
  expect(away()).toEqual([false]);
  expect(petThrows()).toBe('toss');
  await act(async () => hands.onThrow('over'));
  expect(petThrows()).toBeUndefined();
});

test('leaving a chat in the middle of a throw does not make the next chat\'s pet throw', async () => {
  await show();
  await start('a');
  expect(petThrows()).toBe('toss');
  await show('other');
  expect(petThrows()).toBeUndefined();
  await later(4_000);
  await show();
  expect(petThrows()).toBeUndefined();
  expect(shown()).toEqual([['run a', 'running']]);
  expect(away()).toEqual([false]);
});

test('a laptop arrives also when the throw is never shown', async () => {
  await show();
  await start('a');
  await later(2_400);
  expect(away()).toEqual([true]);
  await later(1_200);
  expect(away()).toEqual([false]);
  expect(petThrows()).toBeUndefined();
});

test('the pet does not throw what a subagent started', async () => {
  await show();
  await start('b', 'agent');
  expect(petThrows()).toBeUndefined();
  expect(flying()).toBe(1);
  await later(1_000);
  expect(away()).toEqual([false]);
});

test('with reduced motion a laptop is just there', async () => {
  const matchMedia = window.matchMedia.bind(window);
  const reduced = spyOn(window, 'matchMedia').mockImplementation((query) => Object.defineProperty(matchMedia(query), 'matches', { value: true }));
  try {
    await show();
    await start('a');
    await later(16);
    expect(away()).toEqual([false]);
    expect(flying()).toBe(0);
  } finally {
    reduced.mockRestore();
  }
});

test('the laptops behind one that leaves hop up to close the gap', async () => {
  for (const id of ['a', 'b', 'c']) await start(id);
  await show();
  await finish('a', exited(0));
  await later(2_650);
  expect(hops).toHaveLength(0);
  await later(450);
  expect(shown().map(([name]) => name)).toEqual(['run b', 'run c']);
  expect(hops).toHaveLength(6);
});

test('only a command that starts while the chat is open is thrown, and an old end is not replayed', async () => {
  await start('a');
  await show();
  await start('b');
  expect(away()).toEqual([false, true]);
  await throwIt();

  await show('other');
  expect(shown()).toEqual([]);
  await finish('a', exited(0));
  await show();
  expect(shown()).toEqual([['run b', 'running']]);
  expect(away()).toEqual([false]);
});

test('commands found by a list after a reload stand there without being thrown', async () => {
  await show();
  await act(async () => modules.replaceDirectoryShells('/repo', [{ id: 'a', sessionID: 'lead', command: 'run a', file: '', startedAt: 1 }], 0));
  await start('b');
  expect(away()).toEqual([false, true]);
});

test('commands past the limit are tucked behind the last laptop under a count, and take the free place', async () => {
  for (const id of ['a', 'b', 'c', 'd']) await start(id);
  await show('lead', 1);
  expect(shown()).toEqual([['run a', 'running']]);
  expect(tucked()).toHaveLength(2);
  expect(button('Background commands: 3')?.textContent).toBe('+3');

  await act(async () => tucked()[0].click());
  expect(document.body.textContent).toContain('run d');
  await act(async () => button('Background commands: 3')?.click());

  await finish('c', exited(0));
  await finish('d', exited(0));
  expect(button('Background commands: 1')).toBeDefined();
  await finish('a', exited(0));
  await later(3_100);
  expect(shown()).toEqual([['run b', 'running']]);
  expect(button('Background commands: 1')).toBeUndefined();
});

test('a laptop that was never drawn is not thrown when it comes back from the count', async () => {
  await show('lead', 1);
  for (const id of ['a', 'b', 'c', 'd']) await start(id);
  await show('lead', 4);
  expect(shown().map(([name]) => name)).toEqual(['run a', 'run b', 'run c', 'run d']);
  expect(away()).toEqual([true, true, true, false]);
});

test('a laptop with keyboard focus stays until the focus leaves', async () => {
  await show();
  await start('a');
  const [laptop] = laptops();
  await act(async () => laptop.focus());
  await finish('a', exited(0));
  await later(2_600);
  await later(950);
  expect(shown()).toEqual([['run a', 'good']]);
  await act(async () => laptop.blur());
  await later(2_600);
  await later(950);
  expect(shown()).toEqual([]);
});

test('a popup opened after a failure shows the output', async () => {
  const read = spyOn(modules.opencodeClient, 'readShellOutput').mockResolvedValue({ output: 'port in use\n', cursor: 12, skipped: false });
  try {
    await show();
    await start('a');
    await finish('a', exited(1));
    await act(async () => laptops()[0].click());
    expect(document.body.textContent).toContain('port in use');
  } finally {
    read.mockRestore();
  }
});

test('a laptop opens its command, and Stop ends it without a result', async () => {
  const read = spyOn(modules.opencodeClient, 'readShellOutput').mockResolvedValue({ output: 'server ready\n', cursor: 13, skipped: false });
  const stop = spyOn(modules.opencodeClient, 'stopBackgroundShells').mockResolvedValue(undefined);
  try {
    await show();
    await start('a', 'agent');
    await act(async () => laptops()[0].click());
    expect(document.body.textContent).toContain('server ready');
    expect(document.body.textContent).toContain('subagent');
    await act(async () => button('Stop run a')?.click());
    expect(stop.mock.calls.map(([call]) => [call.sessionID, call.shells.map(({ shellID }) => shellID)])).toEqual([['agent', ['a']]]);

    await finish('a', { kind: 'removed' });
    expect(shown()).toEqual([['run a', 'stopped']]);
    await later(5_000);
    expect(shown()).toHaveLength(1);
    await act(async () => laptops()[0].click());
    await act(async () => laptops()[0].blur());
    await later(0);
    await later(950);
    expect(shown()).toEqual([]);
  } finally {
    read.mockRestore();
    stop.mockRestore();
  }
});
