import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import type { BuddyState } from '@/components/chat/buddies/buddyState';
import type { Mail } from '@/components/chat/buddies/swarmMail';
import { useBuddyMail } from './useBuddyMail';

const NONE: readonly Mail[] = [];
const BEFORE_TAKE_OFF_MS = 300;
const ONE_MAIL_MS = 4_000;

type Shown = { id: string; state: BuddyState };

let root: Root;
let result: ReturnType<typeof useBuddyMail>;
const originals = new Map<string, PropertyDescriptor | undefined>();

const Probe: React.FC<{ rootId: string; arrived: readonly Mail[]; shown: readonly Shown[] }> = ({ rootId, arrived, shown }) => {
  const { layerRef, mail, phase } = useBuddyMail(rootId, arrived, shown);
  result = { layerRef, mail, phase };
  return (
    <div data-composer-slot>
      {shown.map(({ id, state }) => <div key={id} data-buddy-state={state}><span data-buddy-id={id} /></div>)}
      <div ref={layerRef}><div /></div>
    </div>
  );
};

const render = (arrived: readonly Mail[], shown: readonly Shown[], rootId = 'lead') => act(async () => root.render(<Probe rootId={rootId} arrived={arrived} shown={shown} />));
const pass = (milliseconds: number) => act(async () => { jest.advanceTimersByTime(milliseconds); });
const inTheAir = () => [...document.querySelectorAll<HTMLElement>('[data-swarm-mail]')].map(({ dataset }) => dataset.swarmMail);

const team = (api: BuddyState, ui: BuddyState): Shown[] => [{ id: 'api', state: api }, { id: 'ui', state: ui }];
const toUi: Mail = { from: 'api', to: ['ui'], toLead: false };

beforeEach(async () => {
  const dom = new Window({ url: 'http://localhost' });
  Object.defineProperty(dom.HTMLElement.prototype, 'animate', { configurable: true, value: () => undefined });
  const globals = { window: dom, document: dom.document, navigator: dom.navigator, CSS: dom.CSS, IS_REACT_ACT_ENVIRONMENT: true };
  for (const [name, value] of Object.entries(globals)) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  jest.useFakeTimers();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await render(NONE, team('think', 'think'));
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

test('mail flies, lands and is cleared away', async () => {
  await render([toUi], team('think', 'think'));
  await pass(400);
  expect(inTheAir()).toEqual(['plane']);
  await pass(400);
  expect(result.phase).toBe('fly');
  await pass(ONE_MAIL_MS);
  expect([result.mail, inTheAir()]).toEqual([null, []]);
});

test('no plane takes off to a buddy that asked for the user after the post arrived', async () => {
  const mail = [toUi];
  await render(mail, team('think', 'think'));
  await pass(BEFORE_TAKE_OFF_MS);
  await render(mail, team('think', 'needs'));
  await pass(100);
  expect([result.mail, inTheAir()]).toEqual([null, []]);
});

test('a letter still goes to the lead when the other receiver now needs the user', async () => {
  const mail = [{ ...toUi, toLead: true }];
  await render(mail, team('think', 'think'));
  await pass(BEFORE_TAKE_OFF_MS);
  await render(mail, team('think', 'needs'));
  await pass(100);
  expect(inTheAir()).toEqual(['letter']);
});

test('nobody mimes a catch when the sender has left', async () => {
  const mail = [toUi];
  await render(mail, team('think', 'think'));
  await pass(BEFORE_TAKE_OFF_MS);
  await render(mail, [{ id: 'ui', state: 'think' }]);
  await pass(100);
  expect(result.mail).toBeNull();
});

test('switching sessions mid-flight removes the plane and the mail behind it', async () => {
  const mail = [toUi, toUi];
  await render(mail, team('think', 'think'));
  await pass(400);
  expect(inTheAir()).toEqual(['plane']);
  await render(mail, team('think', 'think'), 'other');
  expect([result.mail, result.phase, inTheAir()]).toEqual([null, 'aim', []]);
  await pass(ONE_MAIL_MS);
  expect(inTheAir()).toEqual([]);
});
