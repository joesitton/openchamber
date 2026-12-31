import { afterAll, afterEach, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import type { ClipName } from '../model/clips';
import type { BorrowedClip } from './clipLibrary';
import type { StagedState } from './clipPlan';
import type { ClipOrder } from './clipProtocol';
import type { PetStage } from './stage';

const GLOBALS = ['window', 'document', 'getComputedStyle', 'CSSStyleSheet', 'ResizeObserver'] as const;
const descriptors = new Map<string, PropertyDescriptor | undefined>();
let win: Window;
let createPetStage: typeof import('./stage').createPetStage;
let clock: ReturnType<typeof spyOn>;
let now = 0;
let frames = new Map<number, () => void>();
let stage: PetStage;
let host: HTMLElement;
let undrawn: Set<ClipName>;
let prepared: ClipName[];
let borrowed: { order: ClipOrder; isBack: boolean; arrive: () => void }[];

beforeAll(async () => {
  win = new Window({ url: 'http://localhost/' });
  let id = 0;
  Object.assign(win, {
    requestAnimationFrame: (run: () => void) => { frames.set(id += 1, run); return id; },
    cancelAnimationFrame: (frame: number) => { frames.delete(frame); },
  });
  const values = { window: win, document: win.document, getComputedStyle: win.getComputedStyle.bind(win), CSSStyleSheet: win.CSSStyleSheet, ResizeObserver: win.ResizeObserver };
  for (const name of GLOBALS) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value: values[name], configurable: true, writable: true });
  }
  ({ createPetStage } = await import('./stage'));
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
  undrawn = new Set();
  borrowed = [];
  prepared = [];
  clock = spyOn(performance, 'now').mockImplementation(() => now);
});

afterEach(() => {
  stage.destroy();
  clock.mockRestore();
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

const borrow = (order: ClipOrder, onChange: () => void): BorrowedClip => {
  // SAFETY: the stage only passes the bitmap on to a canvas context, which happy-dom does not have.
  const bitmap = { width: 8, height: 8, close: () => undefined } as ImageBitmap;
  const pictures: BorrowedClip['pictures'] = { first: null, sheet: undrawn.has(order.clip) ? null : bitmap, hasFailed: false };
  const loan = { order, isBack: false, arrive: () => { Object.assign(pictures, { sheet: bitmap }); onChange(); } };
  borrowed.push(loan);
  return { pictures, giveBack: () => { loan.isBack = true; } };
};

const start = (state: StagedState, dropsIn = false) => {
  host = document.createElement('span');
  Object.defineProperty(host, 'offsetWidth', { value: 36 });
  document.body.append(host);
  stage = createPetStage(host, { kind: 'cat', coat: 0, hasHat: false }, { dropsIn, borrow, prepare: ({ clip }) => { prepared.push(clip); } });
  stage.show(state);
};
const asked = () => borrowed.map(({ order: { clip, still } }) => (still ? `${clip} still` : clip));
const settledState = () => host.shadowRoot?.querySelector<HTMLElement>('.v')?.dataset.state;
const height = (): number => -Number(/\* (-?[\d.]+)/.exec(host.shadowRoot?.querySelector<HTMLElement>('.lift')?.style.transform ?? '')?.[1] ?? 0) * 36;

test('a pet turns to its work, and says what it does only once it is there', () => {
  start('think');
  expect(settledState()).toBe('think');
  stage.show('edit');
  expect(settledState()).toBe('');
  play(500);
  expect(settledState()).toBe('edit');
  expect(asked()).toEqual(['stand', 'turnEdit', 'edit']);
});

test('a pet that changes its mind while turning finishes the turn and turns back', () => {
  start('think');
  stage.show('edit');
  play(100);
  stage.show('needs');
  play(900);
  expect(settledState()).toBe('needs');
  expect(asked()).toEqual(['stand', 'turnEdit', 'needs']);
});

test('a turn that is not drawn in time is skipped, but still gets drawn for the next one', () => {
  undrawn.add('turnEdit');
  start('think');
  stage.show('edit');
  play(400);
  expect(settledState()).toBe('');
  play(500);
  expect(settledState()).toBe('edit');
  expect(borrowed.find(({ order }) => order.clip === 'turnEdit')?.isBack).toBe(false);
});

test('the old pose stays until the new one has a picture', () => {
  undrawn.add('needs');
  start('think');
  stage.show('needs');
  play(2_000);
  expect(borrowed[0]).toMatchObject({ order: { clip: 'stand' }, isBack: false });
  borrowed[1].arrive();
  play(32);
  expect(settledState()).toBe('needs');
  expect(borrowed[0].isBack).toBe(true);
});

test('a pet that fails is seen falling, one met on arrival already lies there', () => {
  start('think');
  stage.show('failed');
  expect(asked()).toEqual(['stand', 'failed']);
  stage.show('think');
  stage.show('failed', true);
  expect(asked().at(-1)).toBe('failed still');
});

test('lifting a pet in the middle of its fall does not end the fall', () => {
  start('think');
  stage.show('failed');
  play(300);
  stage.hover(true);
  play(300);
  expect(asked()).toEqual(['stand', 'failed']);
});

test('a hovered pet floats and dangles, and comes back down', () => {
  start('think');
  stage.hover(true);
  play(900);
  expect(height()).toBeGreaterThan(5);
  expect(asked().at(-1)).toBe('held');
  stage.hover(false);
  play(2_000);
  expect(height()).toBeCloseTo(0, 1);
  expect(settledState()).toBe('think');
});

test('a still pet draws one picture and leaves the page alone', () => {
  start('rest');
  stage.still(true);
  play(1_000);
  expect(asked().at(-1)).toBe('stand still');
  expect(frames.size).toBe(0);
});

test('a working pet has its endings drawn ahead, a resting one does not', () => {
  start('think');
  expect(prepared).toEqual(['done', 'failed']);
  stage.destroy();

  prepared = [];
  start('rest');
  stage.still(true);
  play(100);
  stage.show('failed', true);
  expect(prepared).toEqual([]);
});

test('a finished cheer leaves the page alone', () => {
  start('think');
  stage.show('done');
  play(3_500);
  expect(settledState()).toBe('done');
  expect(frames.size).toBe(0);
});

test('a new pet drops in, unless its fall is not drawn in time', () => {
  start('think', true);
  expect(asked()).toEqual(['arrives']);
  play(3_000);
  expect(settledState()).toBe('think');
  stage.destroy();

  borrowed = [];
  undrawn.add('arrives');
  start('think', true);
  play(2_000);
  expect(asked()).toEqual(['arrives', 'stand']);
  expect(settledState()).toBe('think');
});

test('with reduced motion every state is one picture, without turns or floating', () => {
  const matchMedia = window.matchMedia.bind(window);
  const reduced = spyOn(window, 'matchMedia').mockImplementation((query) => Object.defineProperty(matchMedia(query), 'matches', { value: true }));
  try {
    start('think', true);
    stage.show('edit');
    stage.hover(true);
    stage.show('failed');
    expect(asked()).toEqual(['stand still', 'edit still', 'failed still']);
    expect(settledState()).toBe('failed');
    expect(height()).toBeCloseTo(0, 5);
    expect(frames.size).toBe(0);
  } finally {
    reduced.mockRestore();
  }
});

const withScreens = (run: (moveTo: (density: number) => void) => void) => {
  const matchMedia = window.matchMedia.bind(window);
  const queries: MediaQueryList[] = [];
  const watched = spyOn(window, 'matchMedia').mockImplementation((query) => {
    const list = matchMedia(query);
    if (query.includes('resolution')) queries.push(list);
    return list;
  });
  const density = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
  const setDensity = (value: number) => Object.defineProperty(window, 'devicePixelRatio', { value, configurable: true, writable: true });
  try {
    setDensity(1);
    run((next) => {
      setDensity(next);
      queries.at(-1)?.dispatchEvent(new window.Event('change'));
    });
  } finally {
    watched.mockRestore();
    if (density) Object.defineProperty(window, 'devicePixelRatio', density);
  }
};

test('a pet is drawn again when the window moves to a sharper screen', () => {
  withScreens((moveTo) => {
    start('think');
    moveTo(2);
    moveTo(3);
    const widths = borrowed.map(({ order }) => order.width);
    expect(widths.map((width) => Math.round(width / widths[0]))).toEqual([1, 2, 3]);
    expect(borrowed.map(({ isBack }) => isBack)).toEqual([true, true, false]);
  });
});

test('a failed pet that is drawn again stays down instead of falling twice', () => {
  withScreens((moveTo) => {
    start('think');
    stage.show('failed');
    play(3_000);
    moveTo(2);
    expect(asked()).toEqual(['stand', 'failed', 'failed still']);
  });
});

test('a pet called back while it leaves is in sight again', () => {
  for (const [ending, attribute] of [['done', 'data-leaving'], ['failed', 'data-fading']] as const) {
    start('think');
    stage.show(ending);
    play(3_500);
    stage.show('leave');
    expect(host.hasAttribute(attribute)).toBe(true);
    stage.show(ending);
    expect(host.hasAttribute(attribute)).toBe(false);
    stage.destroy();
  }
});

test('a pet that leaves gives back every clip it borrowed', () => {
  start('think');
  stage.show('edit');
  play(500);
  stage.destroy();
  expect(borrowed.every(({ isBack }) => isBack)).toBe(true);
});
