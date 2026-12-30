import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, spyOn, test } from 'bun:test';
import { Window } from 'happy-dom';
import { PET_COATS, PET_KINDS, PET_SETS, type PetKind } from '../petState';
import type { PetStage, StagedState } from './stage';

const GLOBALS = ['window', 'document', 'getComputedStyle', 'CSSStyleSheet', 'DOMMatrix'] as const;
const descriptors = new Map<string, PropertyDescriptor | undefined>();
let win: Window;
let createPetStage: typeof import('./stage').createPetStage;
let clock: ReturnType<typeof spyOn>;
let now = 0;
let frames = new Map<number, () => void>();
let stage: PetStage;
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

const start = (kind: PetKind, state: StagedState, hasHat = false) => {
  host = document.createElement('span');
  document.body.append(host);
  stage = createPetStage(host, { kind, coat: 0, hasHat }, 0);
  stage.show(state);
};

const drawnPart = (selector: string): SVGElement => {
  const part = host.shadowRoot?.querySelector<SVGElement>(selector);
  if (!part) throw new Error(`Expected ${selector} in the drawing`);
  return part;
};

const withReducedMotion = (run: () => void) => {
  const matchMedia = window.matchMedia.bind(window);
  const reduced = spyOn(window, 'matchMedia').mockImplementation((query) => Object.defineProperty(matchMedia(query), 'matches', { value: true }));
  try {
    run();
  } finally {
    reduced.mockRestore();
  }
};

type Move = { part: Element; keyframes: Keyframe[]; options: number | KeyframeAnimationOptions | undefined };

const movesDuring = (run: () => void): Move[] => {
  const moves: Move[] = [];
  const { animate } = window.Element.prototype;
  window.Element.prototype.animate = function record(this: Element, keyframes, options) {
    moves.push({ part: this, keyframes: Array.isArray(keyframes) ? keyframes : [], options });
    return animate.call(this, keyframes, options);
  };
  try {
    run();
    return moves;
  } finally {
    window.Element.prototype.animate = animate;
  }
};

const liftOf = (): number => {
  const transform = host.shadowRoot?.querySelector<SVGElement>('.lift')?.style.transform ?? '';
  return -Number(/translateY\((-?[\d.]+)px\)/.exec(transform)?.[1] ?? 0);
};

const drawnState = () => host.shadowRoot?.querySelector<HTMLElement>('.v')?.dataset;

test('a lifted pet keeps its height when its drawing changes', () => {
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

test('a pet on the ground stays there when its drawing changes', () => {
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

const babies = () => ['.k1', '.k2'].map((name) => {
  const { classList } = drawnPart(name);
  return classList.contains('here') ? 'here' : classList.contains('gone') ? 'gone' : 'none';
});

test('a pet has one baby for one subagent and never more than two', () => {
  start('cat', 'kids');
  expect(babies()).toEqual(['here', 'none']);
  stage.helpers(3);
  expect(babies()).toEqual(['here', 'here']);
  stage.helpers(1);
  expect(babies()).toEqual(['here', 'gone']);

  stage.show('think');
  expect(babies()).toEqual(['gone', 'gone']);
  stage.helpers(2);
  expect(babies()).toEqual(['gone', 'gone']);
  jest.advanceTimersByTime(2_000);
  expect(drawnState()?.state).toBe('think');
  stage.show('kids');
  expect(babies()).toEqual(['here', 'here']);
});

test('with reduced motion a hovered pet that works again after failing stays on the ground', () => {
  withReducedMotion(() => {
    start('cat', 'think');
    stage.hover(true);
    stage.show('failed');
    stage.show('think');
    expect(drawnState()?.state).toBe('think');
    expect(liftOf()).toBeCloseTo(0, 1);
    stage.hover(false);
    expect(liftOf()).toBeCloseTo(0, 1);
  });
});

const TILTED = 'matrix(0.98, -0.19, 0.19, 0.98, 0, 0)';

test('a new drawing eases its tail once from where the last one held it', () => {
  start('cat', 'think');
  drawnPart('.body .tail').style.transform = TILTED;
  const moves = movesDuring(() => stage.show('term'));
  const tail = drawnPart('.tail');
  const blends = moves.filter(({ part }) => part === tail);
  expect(blends).toHaveLength(1);
  const [from, to] = blends[0].keyframes;
  const held = new DOMMatrix(String(from.transform));
  expect(held.a).toBeCloseTo(0.98, 3);
  expect(held.b).toBeCloseTo(-0.19, 3);
  expect(to.transform).toBe('none');
  expect(blends[0].options).toMatchObject({ composite: 'add' });
});

test('the head turns towards its work from facing forward', () => {
  start('cat', 'think');
  const moves = movesDuring(() => stage.show('term'));
  const face = drawnPart('.face');
  expect(moves.filter(({ part }) => part === face).map(({ keyframes }) => keyframes)).toEqual([[{ transform: 'none' }, {}]]);
});

test('nothing eases in on the first drawing', () => {
  expect(movesDuring(() => start('cat', 'term'))).toEqual([]);
});

test('nothing eases between drawings with reduced motion', () => {
  withReducedMotion(() => {
    start('cat', 'think');
    drawnPart('.body .tail').style.transform = TILTED;
    expect(movesDuring(() => stage.show('term'))).toEqual([]);
  });
});

for (const [from, to] of [['edit', 'term'], ['term', 'edit']] as const) {
  test(`the laptop stays out from ${from} to ${to} and only its screen changes`, () => {
    start('cat', from);
    drawnPart('.v').classList.add('held');
    const laptop = drawnPart('.prop');
    const oldWindow = drawnPart('.window');
    stage.show(to);
    expect(drawnState()?.s).toBe(to);
    expect(drawnPart('.prop')).toBe(laptop);
    expect(drawnPart('.v').classList.contains('in')).toBe(false);
    expect(drawnPart('.window:last-child')).not.toBe(oldWindow);
    expect(drawnPart('.window:last-child').querySelector('.scroll') !== null).toBe(to === 'edit');
    jest.advanceTimersByTime(1_000);
    expect(host.shadowRoot?.querySelectorAll('.window')).toHaveLength(1);
    expect(oldWindow.isConnected).toBe(false);
  });
}

test('with reduced motion the laptop swaps its screen at once', () => {
  withReducedMotion(() => {
    start('cat', 'edit');
    expect(movesDuring(() => stage.show('term'))).toEqual([]);
    expect(host.shadowRoot?.querySelectorAll('.window')).toHaveLength(1);
  });
});

test('a pet that has failed falls, but one met on arrival already lies there', () => {
  start('cat', 'think');
  stage.show('failed');
  expect(drawnPart('.v').classList.contains('falls')).toBe(true);
  start('cat', 'think');
  stage.show('failed', true);
  expect(drawnPart('.v').classList.contains('falls')).toBe(false);
});

const glassesIn = (): number => host.shadowRoot?.querySelectorAll('.arm.near:not(.halo) .paw .tool').length ?? 0;

for (const [from, to] of [['read', 'find'], ['find', 'read']] as const) {
  test(`the paper stays in hand from ${from} to ${to} and only the glass comes or goes`, () => {
    start('cat', from);
    drawnPart('.v').classList.add('held');
    const paper = drawnPart('.prop');
    const farPaw = drawnPart('.arm.far:not(.halo) .paw');
    stage.show(to);
    expect(drawnState()?.s).toBe(to);
    expect(drawnPart('.prop')).toBe(paper);
    expect(drawnPart('.arm.far:not(.halo) .paw')).toBe(farPaw);
    expect(drawnPart('.v').classList.contains('in')).toBe(false);
    jest.advanceTimersByTime(1_000);
    expect(paper.querySelector('.leaf') !== null).toBe(to === 'read');
    expect(paper.querySelector('.file') !== null).toBe(to === 'find');
    expect(glassesIn()).toBe(to === 'find' ? 1 : 0);
  });
}

test('with reduced motion the paper changes at once', () => {
  withReducedMotion(() => {
    start('cat', 'read');
    expect(movesDuring(() => stage.show('find'))).toEqual([]);
    expect(drawnPart('.prop').querySelector('.leaf')).toBeNull();
  });
});

test('a book is still put away before the laptop comes out', () => {
  start('cat', 'read');
  stage.show('term');
  expect(drawnState()?.s).toBe('read');
  jest.advanceTimersByTime(1_000);
  expect(drawnState()?.s).toBe('term');
});

const numbersIn = (element: Element | null | undefined): number[] => (
  (element?.getAttribute('transform') ?? '').match(/-?[\d.]+/g)?.map(Number) ?? []
);

for (const { kind, within } of [{ kind: 'cat', within: 0.1 }, { kind: 'frog', within: 3 }] as const) {
  test(`a failed ${kind}'s hat starts its fall where it was worn`, () => {
    start(kind, 'think', true);
    const [wornX, wornY] = numbersIn(drawnPart('.band').closest('g[transform^="translate(20"]'));
    const tippedBy = kind === 'frog' ? 2.6 : 0;
    stage.show('failed');
    const hat = drawnPart('.fallen');
    const [landsX, landsY] = numbersIn(hat.parentElement);
    const startOf = (name: string) => Number.parseFloat(hat.style.getPropertyValue(name));
    expect(Math.abs(landsX + startOf('--hx') - wornX)).toBeLessThan(within);
    expect(Math.abs(landsY + startOf('--hy') - wornY - tippedBy)).toBeLessThan(within);
    expect(startOf('--hs')).toBeGreaterThan(1);
  });
}

const missingReferences = (): string[] => {
  const drawing = host.shadowRoot?.innerHTML ?? '';
  return [...drawing.matchAll(/url\(#(\w+)\)/g)].map(([, id]) => id).filter((id) => !drawing.includes(`id="${id}"`));
};

for (const kind of PET_KINDS) {
  test(`a ${kind} has a drawing and a hat for every state`, () => {
    for (const state of ['rest', 'think', 'needs', 'kids', 'read', 'find', 'edit', 'term', 'failed'] as const) {
      start(kind, state, true);
      expect(drawnPart('.felt')).toBeDefined();
      expect(/undefined|NaN/.exec(host.shadowRoot?.innerHTML ?? '')).toBeNull();
      expect(missingReferences()).toEqual([]);
      stage.destroy();
    }
  });
}

test('every kind has three different coats', () => {
  for (const kind of PET_KINDS) {
    const bodies = PET_COATS.map((_, coat) => {
      host = document.createElement('span');
      stage = createPetStage(host, { kind, coat, hasHat: false }, 0);
      stage.destroy();
      return host.style.getPropertyValue('--r1');
    });
    expect(bodies.every((color) => color.startsWith('#'))).toBe(true);
    expect(new Set(bodies).size).toBe(3);
  }
});

test('an elemental that is not alive falls asleep instead of dying', () => {
  for (const kind of PET_SETS.elementals.filter((elemental) => elemental !== 'ghost')) {
    start(kind, 'failed');
    expect(host.shadowRoot?.querySelector('.xx,.tongue')).toBeNull();
    stage.destroy();
  }
  start('cactus', 'failed');
  expect(drawnPart('.xx')).toBeDefined();
  expect(drawnPart('.tongue')).toBeDefined();
});

const placeOfFailed = (kind: PetKind, lifted: boolean): string => {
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
const heightIn = (transform: string, kind: PetKind): number => (
  Number((kind === 'ghost' ? /^translate\(20 (-?[\d.]+)\)/ : /translate\(0 (-?[\d.]+)\)/).exec(transform)?.[1])
);

for (const kind of ['cat', 'ghost'] as const) {
  test(`a lifted ${kind} fails from where it floats`, () => {
    const ground = heightIn(placeOfFailed(kind, false), kind);
    const floating = heightIn(placeOfFailed(kind, true), kind);
    expect(ground - floating).toBeGreaterThan(5);
  });
}
