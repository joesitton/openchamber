import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';

const browser = new Window({ url: 'http://localhost' });
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, Element: browser.Element, HTMLElement: browser.HTMLElement, Node: browser.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, key, { value, configurable: true });

const { HomeFlow } = await import('./HomeFlow');
const { homeFlowKey } = await import('./homeFlowKey');

type Frames = { translate?: string[]; opacity?: number[]; scale?: number[] };
type Played = { key: string | null; frames: Frames; isGhost: boolean; end: () => void };
let played: Played[] = [];
let root: Root;
let host: HTMLElement;
const ROW_PX = 50;
let columns = 1;

const List = ({ order }: { order: string[] }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  return (
    <div ref={ref}>
      <HomeFlow order={order} root={() => ref.current}>
        {order.map((key) => <p key={key} {...homeFlowKey(key)}>{key}</p>)}
      </HomeFlow>
    </div>
  );
};
const show = (order: string[]) => act(async () => root.render(<List order={order} />));

beforeEach(() => {
  played = [];
  columns = 1;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  Object.assign(HTMLElement.prototype, {
    getBoundingClientRect(this: HTMLElement) {
      const index = this.parentElement ? [...this.parentElement.children].indexOf(this) : 0;
      if (this.tagName !== 'P') return { left: 0, top: 0, width: 100, height: ROW_PX };
      return { left: (index % columns) * 100, top: Math.floor(index / columns) * ROW_PX, width: 100, height: ROW_PX };
    },
    animate(this: HTMLElement, frames: Frames) {
      let end: () => void = () => {};
      const finished = new Promise<void>((resolve) => { end = resolve; });
      played.push({ key: this.getAttribute('data-home-flow'), frames, isGhost: this.inert, end });
      return { finished };
    },
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

test('a card that changes place slides from where it was, and one that stays put does not move', async () => {
  await show(['a', 'b', 'c']);
  await show(['a', 'c', 'b']);
  expect(played.map(({ key, frames }) => [key, frames.translate])).toEqual([
    ['c', [`0px ${ROW_PX}px`, '0 0']],
    ['b', [`0px ${-ROW_PX}px`, '0 0']],
  ]);
});

test('a new card fades in while the others make room for it', async () => {
  await show(['a', 'b']);
  await show(['new', 'a', 'b']);
  expect(played.map(({ key, frames }) => [key, Object.keys(frames)])).toEqual([
    ['new', ['opacity', 'scale']],
    ['a', ['translate']],
    ['b', ['translate']],
  ]);
});

test('a card pushed onto the next row is simply there, it does not fly across', async () => {
  columns = 2;
  await show(['a', 'b', 'c']);
  await show(['new', 'a', 'b', 'c']);
  expect(played.map(({ key, frames }) => [key, Object.keys(frames)])).toEqual([
    ['new', ['opacity', 'scale']],
    ['a', ['translate']],
    ['c', ['translate']],
  ]);
});

test('a card that goes fades out where it stood and is gone after that', async () => {
  await show(['a', 'b', 'c']);
  await show(['a', 'c']);
  const ghost = played.find(({ isGhost }) => isGhost);
  expect(ghost?.frames.opacity).toEqual([1, 0]);
  expect(host.querySelector<HTMLElement>('[inert]')?.style.top).toBe(`${ROW_PX}px`);
  expect(host.querySelectorAll('[data-home-flow]').length).toBe(2);
  await act(async () => ghost?.end());
  expect(host.querySelector('[inert]')).toBeNull();
});

test('nothing plays while the cards stay as they are', async () => {
  await show(['a', 'b']);
  await show(['a', 'b']);
  expect(played).toEqual([]);
});
