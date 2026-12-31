import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import type { ShellEnd } from '@/lib/opencode/background-shell';
import type { SyncEvent } from '@/lib/opencode/events';
import type { Session } from '@/lib/opencode/model';

const GLOBALS = ['window', 'document', 'navigator', 'localStorage', 'HTMLElement', 'Element', 'Node', 'ShadowRoot', 'MutationObserver', 'ResizeObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'PointerEvent', 'MouseEvent', 'KeyboardEvent', 'Event'] as const;
const descriptors = new Map<string, PropertyDescriptor | undefined>();
let win: Window;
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
});

const session = (id: string, parentID?: string): Session => ({
  id, parentID, projectID: 'project', directory: '/repo', title: id, cost: 0, time: { created: 1, updated: 1 },
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
});

const Laptops = ({ id, limit }: { id: string; limit: number }) => {
  const laptops = modules.useLaptops(id, limit);
  return <modules.BackgroundLaptops key={id} {...laptops} session={{ id, directory: '/repo' }} chat={null} />;
};
const show = (id = 'lead', limit = 3) => act(async () => root.render(<modules.I18nProvider><Laptops id={id} limit={limit} /></modules.I18nProvider>));
const send = (...events: SyncEvent[]) => act(async () => modules.applyBackgroundShellEvents('/repo', events));
const start = (id: string, sessionID = 'lead') => send(
  { type: 'shell.started', properties: { shell: { id, sessionID, command: `run ${id}`, file: `/tmp/${id}`, startedAt: Date.now() } } },
  { type: 'message.tool.transition', properties: { sessionID, messageID: 'm', partID: id, transition: { kind: 'success', output: '', metadata: { status: 'running', shellID: id }, executed: true, end: 1 } } },
);
const finish = (shellID: string, end: ShellEnd) => send({ type: 'shell.ended', properties: { shellID, end, endedAt: Date.now() } });
const exited = (exit: number): ShellEnd => ({ kind: 'exited', status: 'exited', exit });
const later = (milliseconds: number) => act(async () => { jest.advanceTimersByTime(milliseconds); });
const laptops = () => [...document.querySelectorAll<HTMLElement>('[data-laptop]')];
const shown = () => laptops().map((laptop) => [laptop.getAttribute('aria-label')?.split(',')[0], laptop.dataset.laptop]);
const button = (label: string) => [...document.querySelectorAll('button')].find((candidate) => candidate.getAttribute('aria-label') === label);

beforeAll(async () => {
  win = new Window({ url: 'http://localhost/' });
  for (const name of GLOBALS) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    const value = name === 'window' ? win : name === 'getComputedStyle' ? win.getComputedStyle.bind(win) : win[name];
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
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
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  document.body.replaceChildren();
});

test('a laptop shows how its command ended, then leaves', async () => {
  await show();
  await start('a');
  await start('b', 'agent');
  await start('elsewhere', 'other');
  expect(shown()).toEqual([['run a', 'running'], ['run b', 'running']]);

  await finish('a', exited(0));
  await finish('b', exited(1));
  expect(shown()).toEqual([['run a', 'good'], ['run b', 'bad']]);
  await later(2_600);
  expect(laptops().every((laptop) => laptop.dataset.leaving === '')).toBe(true);
  await later(900);
  expect(shown()).toHaveLength(2);
  await later(50);
  expect(shown()).toEqual([]);
});

test('only a command that starts while the chat is open hops in, and an old end is not replayed', async () => {
  await start('a');
  await show();
  await start('b');
  expect(laptops().map((laptop) => laptop.dataset.arrives)).toEqual([undefined, '']);

  await show('other');
  expect(shown()).toEqual([]);
  await finish('a', exited(0));
  await show();
  expect(shown()).toEqual([['run b', 'running']]);
  expect(laptops()[0].dataset.arrives).toBeUndefined();
});

test('commands found by a list after a reload stand there without hopping in, and a hop plays once', async () => {
  await show();
  await act(async () => modules.replaceDirectoryShells('/repo', [{ id: 'a', sessionID: 'lead', command: 'run a', file: '', startedAt: 1 }], 0));
  await start('b');
  expect(laptops().map((laptop) => laptop.dataset.arrives)).toEqual([undefined, '']);
  await act(async () => laptops()[1].dispatchEvent(new Event('animationend', { bubbles: true })));
  expect(laptops()[1].dataset.arrives).toBeUndefined();
});

test('commands past the limit fold into a count and take the free place', async () => {
  await show('lead', 1);
  await start('a');
  await start('b');
  await start('c');
  expect(shown()).toEqual([['run a', 'running']]);
  expect(button('Background commands: 2')?.textContent).toBe('+2');

  await finish('c', exited(0));
  expect(button('Background commands: 1')).toBeDefined();
  await finish('a', exited(0));
  await later(2_600);
  await later(950);
  expect(shown()).toEqual([['run b', 'running']]);
});

test('a laptop that comes back from the count does not hop again', async () => {
  const arriving = () => laptops().map((laptop) => laptop.dataset.arrives);
  await show();
  await start('a');
  await start('b');
  expect(arriving()).toEqual(['', '']);
  await show('lead', 1);
  await start('c');
  await show();
  expect(shown().map(([name]) => name)).toEqual(['run a', 'run b', 'run c']);
  expect(arriving()).toEqual(['', undefined, undefined]);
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
