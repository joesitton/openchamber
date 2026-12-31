import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { ShortcutRegistry } from './registry';

Object.defineProperty(globalThis, 'KeyboardEvent', { value: new Window().KeyboardEvent, configurable: true });

test('the first registration wins and a later unregister cannot remove it', () => {
  const registry = new ShortcutRegistry();
  const firstHandler = () => undefined;
  const first = registry.register('open_settings', firstHandler);
  const replacement = registry.register('open_settings', () => false);

  replacement();

  expect(registry.get('open_settings')).toBe(firstHandler);
  first();
  expect(registry.get('open_settings')).toBe(undefined);
});

test('a later registration takes over after the first unregisters', () => {
  const registry = new ShortcutRegistry();
  const firstHandler = () => undefined;
  const secondHandler = () => false;
  const first = registry.register('open_settings', firstHandler);
  registry.register('open_settings', secondHandler);

  expect(registry.get('open_settings')).toBe(firstHandler);
  first();
  expect(registry.get('open_settings')).toBe(secondHandler);
});

test('suspends all handlers until every idempotent cleanup completes', () => {
  const registry = new ShortcutRegistry();
  const handler = () => undefined;
  registry.register('open_settings', handler);

  const resumeFirst = registry.suspend();
  const resumeSecond = registry.suspend();
  expect(registry.get('open_settings')).toBe(undefined);
  expect(registry.isSuspended()).toBe(true);

  resumeFirst();
  resumeFirst();
  expect(registry.get('open_settings')).toBe(undefined);
  resumeSecond();
  resumeSecond();
  expect(registry.get('open_settings')).toBe(handler);
  expect(registry.isSuspended()).toBe(false);
});

test('invoke goes on to the next handler when one declines', () => {
  const registry = new ShortcutRegistry();
  const called: string[] = [];
  expect(registry.invoke('toggle_live_edits')).toBe(false);
  registry.register('toggle_live_edits', () => { called.push('declines'); return false; });
  expect(registry.invoke('toggle_live_edits')).toBe(false);
  registry.register('toggle_live_edits', () => { called.push('acts'); });
  registry.register('toggle_live_edits', () => { called.push('never reached'); });
  called.length = 0;
  expect(registry.invoke('toggle_live_edits')).toBe(true);
  expect(called).toEqual(['declines', 'acts']);
});

test('getAll lists every registration in order and nothing while suspended', () => {
  const registry = new ShortcutRegistry();
  const firstHandler = () => false;
  const secondHandler = () => undefined;
  registry.register('find_in_file', firstHandler);
  const second = registry.register('find_in_file', secondHandler);

  expect(registry.getAll('find_in_file')).toEqual([firstHandler, secondHandler]);
  const resume = registry.suspend();
  expect(registry.getAll('find_in_file')).toEqual([]);
  resume();
  second();
  expect(registry.getAll('find_in_file')).toEqual([firstHandler]);
});
