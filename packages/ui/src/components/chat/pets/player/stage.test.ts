import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import type { ClipName } from '../model/clips';
import type { BorrowedClip } from './clipLibrary';
import type { StagedState } from './clipPlan';
import type { PetOrder } from './clipProtocol';
import type { PetStage, ThrowMoment } from './stage';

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
let borrowed: { order: PetOrder; isBack: boolean; arrive: () => void }[];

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

const borrow = (order: PetOrder, onChange: () => void): BorrowedClip => {
  // SAFETY: the stage only passes the bitmap on to a canvas context, which happy-dom does not have.
  const bitmap = { width: 8, height: 8, close: () => undefined } as ImageBitmap;
  const pictures: BorrowedClip['pictures'] = { first: null, sheet: undrawn.has(order.clip) ? null : bitmap, hasFailed: false };
  const loan = { order, isBack: false, arrive: () => { Object.assign(pictures, { sheet: bitmap }); onChange(); } };
  borrowed.push(loan);
  return { pictures, giveBack: () => { loan.isBack = true; } };
};

const start = (state: StagedState, dropsIn = false, onThrow?: (moment: ThrowMoment) => void, blinks = false) => {
  host = document.createElement('span');
  Object.defineProperty(host, 'offsetWidth', { value: 36 });
  document.body.append(host);
  stage = createPetStage(host, { kind: 'cat', coat: 0, hasHat: false }, { dropsIn, blinks, onThrow, borrow, prepare: ({ clip }) => { prepared.push(clip); } });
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

test('a shadow stays on the ground and fades while its pet floats', () => {
  const shadow = () => Number(host.shadowRoot?.querySelector<HTMLElement>('.shade')?.style.opacity || 1);
  start('think');
  play(100);
  expect(shadow()).toBeCloseTo(1, 1);
  stage.hover(true);
  play(900);
  expect(shadow()).toBeLessThan(0.6);
  expect(host.shadowRoot?.querySelector('.lift .shade')).toBeNull();
  stage.hover(false);
  play(2_000);
  expect(shadow()).toBeCloseTo(1, 1);
});

test('a still pet draws one picture and leaves the page alone', () => {
  start('rest');
  stage.still(true);
  play(1_000);
  expect(asked().at(-1)).toBe('stand still');
  expect(frames.size).toBe(0);
});

const withRestingPet = (state: StagedState, run: (wait: (milliseconds: number) => void) => void) => {
  jest.useFakeTimers();
  const playedClock = spyOn(performance, 'now').mockImplementation(() => now);
  const chance = spyOn(Math, 'random').mockReturnValue(0.5);
  try {
    start(state, false, undefined, true);
    stage.still(true);
    play(200);
    run((milliseconds) => jest.advanceTimersByTime(milliseconds));
  } finally {
    stage.destroy();
    chance.mockRestore();
    playedClock.mockRestore();
    jest.useRealTimers();
  }
};

test('a resting pet blinks now and then, and leaves the page alone in between', () => withRestingPet('rest', (wait) => {
  wait(2_900);
  expect(asked().at(-1)).toBe('stand still');
  wait(4_200);
  play(400);
  expect(asked().slice(-2)).toEqual(['blink', 'stand still']);
  expect(frames.size).toBe(0);
  const { length } = borrowed;
  wait(7_100);
  play(400);
  expect(borrowed.slice(length).map(({ order }) => order.clip)).toEqual(['stand']);
}));

test('a pet that failed, is lifted, works or is off screen does not blink', () => {
  const before: [StagedState, () => void][] = [
    ['failed', () => undefined],
    ['rest', () => { stage.still(false); stage.show('edit'); play(900); }],
    ['rest', () => { stage.still(false); stage.hover(true); }],
    ['rest', () => host.setAttribute('data-paused', '')],
  ];
  for (const [state, change] of before) {
    withRestingPet(state, (wait) => {
      change();
      wait(30_000);
      play(400);
      expect(asked()).not.toContain('blink');
    });
    borrowed = [];
  }
});

test('a blink that is not drawn in time is left out, and a later one plays', () => withRestingPet('rest', (wait) => {
  undrawn.add('blink');
  wait(7_100);
  play(1_000);
  expect(asked().at(-1)).toBe('blink');
  expect(frames.size).toBe(0);
  borrowed.at(-1)?.arrive();
  expect(frames.size).toBe(0);
  wait(7_100);
  play(400);
  expect(asked().at(-1)).toBe('stand still');
  stage.still(false);
  stage.show('edit');
  play(100);
  expect(asked().at(-1)).toBe('turnEdit');
}));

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

test('a pet says when it lets go of the laptop and when the throw is over, once each', () => {
  const told: string[] = [];
  start('term', false, (moment) => told.push(moment));
  expect(prepared).toEqual(['done', 'failed', 'toss', 'kick']);
  stage.show('toss');
  play(400);
  expect(told).toEqual([]);
  play(200);
  expect(told).toEqual(['letsGo']);
  play(2_000);
  expect(told).toEqual(['letsGo', 'over']);
});

test('pointing at a pet that turns to throw does not freeze the throw', () => {
  const told: string[] = [];
  start('think', false, (moment) => told.push(moment));
  stage.show('toss');
  play(100);
  stage.hover(true);
  play(3_000);
  expect(asked()).toEqual(['stand', 'turnTerm', 'toss']);
  expect(told).toEqual(['letsGo', 'over']);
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
