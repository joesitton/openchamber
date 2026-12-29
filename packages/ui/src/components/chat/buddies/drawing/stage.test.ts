import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import type { BuddyKind } from '../buddyState';
import type { BuddyStage, StagedState } from './stage';

const GLOBALS = ['window', 'document', 'getComputedStyle', 'CSSStyleSheet', 'DOMMatrix'] as const;
const descriptors = new Map<string, PropertyDescriptor | undefined>();
let win: Window;
let createBuddyStage: typeof import('./stage').createBuddyStage;
let clock: ReturnType<typeof spyOn>;
let now = 0;
let frames = new Map<number, () => void>();
let stage: BuddyStage;
let host: HTMLElement;

beforeAll(async () => {
  win = new Window({ url: 'http://localhost/' });
  let id = 0;
  Object.assign(win, {
    requestAnimationFrame: (run: () => void) => { frames.set(id += 1, run); return id; },
    cancelAnimationFrame: (frame: number) => { frames.delete(frame); },
  });
  const values = { window: win, document: win.document, getComputedStyle: win.getComputedStyle.bind(win), CSSStyleSheet: win.CSSStyleSheet, DOMMatrix: win.DOMMatrix };
  for (const name of GLOBALS) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value: values[name], configurable: true, writable: true });
  }
  ({ createBuddyStage } = await import('./stage'));
});

afterAll(async () => {
  await win.happyDOM.close();
  for (const [name, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

beforeEach(() => {
  now = 0;
  frames = new Map();
  jest.useFakeTimers();
  clock = spyOn(performance, 'now').mockImplementation(() => now);
});

afterEach(() => {
  stage.destroy();
  clock.mockRestore();
  jest.useRealTimers();
  document.body.replaceChildren();
});

const play = (milliseconds: number) => {
  for (const end = now + milliseconds; now < end;) {
    now += 16;
    const due = frames;
    frames = new Map();
    for (const run of due.values()) run();
  }
};

const start = (kind: BuddyKind, state: StagedState) => {
  host = document.createElement('span');
  document.body.append(host);
  stage = createBuddyStage(host, { kind, coat: 0, hasHat: false }, 0);
  stage.show(state);
};

const liftOf = (): number => {
  const transform = host.shadowRoot?.querySelector<SVGElement>('.lift')?.style.transform ?? '';
  return -Number(/translateY\((-?[\d.]+)px\)/.exec(transform)?.[1] ?? 0);
};

const drawnState = () => host.shadowRoot?.querySelector<HTMLElement>('.v')?.dataset;

test('a lifted buddy keeps its height when its drawing changes', () => {
  start('cat', 'think');
  stage.hover(true);
  play(800);
  const height = liftOf();
  expect(height).toBeGreaterThan(5);

  stage.show('term');
  expect(drawnState()?.s).toBe('term');
  expect(liftOf()).toBeCloseTo(height, 1);

  stage.show('needs');
  jest.advanceTimersByTime(5_000);
  expect(drawnState()?.state).toBe('needs');
  expect(liftOf()).toBeCloseTo(height, 1);

  stage.hover(false);
  play(1_500);
  expect(liftOf()).toBeCloseTo(0, 1);
});

test('a buddy on the ground stays there when its drawing changes', () => {
  start('cat', 'think');
  stage.show('term');
  play(200);
  expect(liftOf()).toBeCloseTo(0, 1);
});

test('a tail that did not move is not blended when the hidden outline reports no transform', () => {
  start('cat', 'think');
  const hidden = host.shadowRoot?.querySelector<SVGElement>('.under .tail');
  const drawn = host.shadowRoot?.querySelector<SVGElement>('.body .tail');
  if (!hidden || !drawn) throw new Error('Expected a hidden and a drawn tail');
  hidden.style.transform = 'none';
  drawn.style.transform = 'matrix(0.98, -0.19, 0.19, 0.98, 0, 0)';
  const blend = spyOn(drawn, 'animate');
  stage.show('kids');
  expect(drawn.isConnected).toBe(true);
  expect(blend).not.toHaveBeenCalled();
});

test('with reduced motion a hovered buddy that works again after failing stays on the ground', () => {
  const matchMedia = window.matchMedia.bind(window);
  const reduced = spyOn(window, 'matchMedia').mockImplementation((query) => Object.defineProperty(matchMedia(query), 'matches', { value: true }));
  try {
    start('cat', 'think');
    stage.hover(true);
    stage.show('failed');
    stage.show('think');
    expect(drawnState()?.state).toBe('think');
    expect(liftOf()).toBeCloseTo(0, 1);
    stage.hover(false);
    expect(liftOf()).toBeCloseTo(0, 1);
  } finally {
    reduced.mockRestore();
  }
});

const placeOfFailed = (kind: BuddyKind, lifted: boolean): string => {
  start(kind, 'think');
  if (lifted) {
    stage.hover(true);
    play(800);
  }
  stage.show('failed');
  const moved = host.shadowRoot?.querySelector(kind === 'ghost' ? '.mv' : '.doll')?.getAttribute('transform') ?? '';
  stage.destroy();
  return moved;
};
const heightIn = (transform: string, kind: BuddyKind): number => (
  Number((kind === 'ghost' ? /^translate\(20 (-?[\d.]+)\)/ : /translate\(0 (-?[\d.]+)\)/).exec(transform)?.[1])
);

for (const kind of ['cat', 'ghost'] as const) {
  test(`a lifted ${kind} fails from where it floats`, () => {
    const ground = heightIn(placeOfFailed(kind, false), kind);
    const floating = heightIn(placeOfFailed(kind, true), kind);
    expect(ground - floating).toBeGreaterThan(5);
  });
}
