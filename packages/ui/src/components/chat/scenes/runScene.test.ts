import { afterEach, beforeEach, expect, test } from 'bun:test';

import { runScene } from './runScene';
import type { Scene, SceneStage } from './scene';

let timers: Map<number, () => void>;
let frames: Map<number, (now: number) => void>;
let nextId: number;
let now: number;
let resized: () => void;
let observing: boolean;
const realWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
const realResizeObserver = globalThis.ResizeObserver;
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;

type Seen = { built: number; steps: number; draws: number; reactions: number; alpha: number; ledgeAlpha: number; stage: SceneStage | null };

const takeOne = <T>(queue: Map<number, T>): T | undefined => {
  const [entry] = queue;
  if (!entry) return undefined;
  queue.delete(entry[0]);
  return entry[1];
};

/** Lets the pending timer and the frame it asks for run, as often as asked. */
const play = (times: number) => {
  for (let i = 0; i < times; i++) {
    takeOne(timers)?.();
    now += 33;
    takeOne(frames)?.(now);
  }
};

beforeEach(() => {
  timers = new Map();
  frames = new Map();
  nextId = 1;
  now = performance.now();
  observing = false;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      devicePixelRatio: 2,
      requestAnimationFrame: (run: (time: number) => void) => { frames.set(nextId, run); return nextId++; },
      cancelAnimationFrame: (id: number) => { frames.delete(id); },
    },
  });
  Object.assign(globalThis, {
    setTimeout: (run: () => void) => { timers.set(nextId, run); return nextId++; },
    clearTimeout: (id: number) => { timers.delete(id); },
  });
  globalThis.ResizeObserver = class {
    constructor(callback: ResizeObserverCallback) { resized = () => callback([], this); }
    observe() { observing = true; }
    unobserve() {}
    disconnect() { observing = false; }
  };
});

afterEach(() => {
  Object.assign(globalThis, { setTimeout: realSetTimeout, clearTimeout: realClearTimeout });
  if (realWindow) Object.defineProperty(globalThis, 'window', realWindow);
  else Reflect.deleteProperty(globalThis, 'window');
  globalThis.ResizeObserver = realResizeObserver;
});

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });

/** The Work Status column, 700 px high with its last card ending at `cardsEnd`. */
const statusColumn = (cardsEnd: number) => {
  const card = { getBoundingClientRect: () => rect(912, 60, 176, cardsEnd - 60) };
  return {
    getBoundingClientRect: () => rect(900, 50, 200, 700),
    querySelector: () => ({ parentElement: { lastElementChild: card } }),
  };
};

const start = (still = false, column: ReturnType<typeof statusColumn> | null = null) => {
  const seen: Seen = { built: 0, steps: 0, draws: 0, reactions: 0, alpha: 1, ledgeAlpha: 0, stage: null };
  const composer = { rect: rect(400, 620, 400, 100) };
  const frame = {
    clientWidth: 1000, clientHeight: 700,
    getBoundingClientRect: () => rect(100, 50, frame.clientWidth, frame.clientHeight),
    querySelector: (selector: string) => (selector.includes('composer') ? { getBoundingClientRect: () => composer.rect } : column),
    addEventListener: () => {}, removeEventListener: () => {},
  };
  const fills: number[][] = [];
  const context = new Proxy({}, {
    get: (_, name) => (...args: number[]) => {
      if (name === 'fillRect') fills.push(args);
      return { addColorStop: () => {} };
    },
    set: (_, name, value) => {
      if (name === 'globalAlpha') seen.alpha = value;
      return true;
    },
  });
  const canvas: HTMLCanvasElement = Object.create({ style: {}, getContext: () => context });
  const createScene = (stage: SceneStage): Scene => {
    seen.built++;
    seen.stage = stage;
    return {
      step: () => { seen.steps++; }, draw: () => { seen.draws++; }, react: () => { seen.reactions++; },
      drawOnLedge: () => { seen.ledgeAlpha = seen.alpha; },
    };
  };
  const around: HTMLElement = Object.create(frame);
  const run = runScene({ canvas, frame: around, createScene, dark: true, strength: 'normal', density: 'normal', still });
  if (!run) throw new Error('the scene did not start');
  return { run, seen, frame, canvas, composer, fills };
};

const lowest = (fills: number[][]) => fills.map(([, top, , height]) => top + height);

test('the status column dims the scene only as far down as its cards go', () => {
  const [lane, ...column] = lowest(start(false, statusColumn(290)).fills);
  expect(lane).toBe(700);
  expect(column[0]).toBe(240);
  expect(Math.max(...column)).toBeLessThan(300);
  expect(Math.max(...lowest(start(false, statusColumn(2000)).fills).slice(1))).toBeGreaterThanOrEqual(700);
});

test('what lands on the composer is drawn at full strength, with or without the status column', () => {
  expect(start().seen.ledgeAlpha).toBe(1);
  expect(start(false, statusColumn(290)).seen.ledgeAlpha).toBe(1);
});

test('a new density builds the scene again and shows it at once, even as a still picture', () => {
  const { run, seen } = start(true);
  run.setDensity('normal');
  expect([seen.built, seen.draws]).toEqual([1, 1]);
  run.setDensity('dense');
  expect([seen.built, seen.draws, seen.stage?.density]).toEqual([2, 2, 1.8]);
});

test('a scene draws only while it is active', () => {
  const { run, seen } = start();
  const first = seen.draws;
  play(5);
  expect(seen.draws).toBe(first);
  run.setActive(true);
  play(5);
  expect(seen.draws).toBe(first + 5);
  run.setActive(false);
  expect([timers.size, frames.size]).toEqual([0, 0]);
  play(5);
  expect(seen.draws).toBe(first + 5);
});

test('with reduced motion a scene is one picture that ignores work and sends', () => {
  const { run, seen } = start(true);
  expect(seen.draws).toBe(1);
  run.setActive(true);
  run.setWorking(true);
  run.react();
  play(10);
  expect([seen.draws, seen.reactions]).toEqual([1, 0]);
  expect(seen.stage?.ledge).toBeNull();
});

test('a still picture is drawn again when the text column moves, and only then', () => {
  const { run, seen, composer } = start(true);
  run.setActive(true);
  composer.rect = rect(200, 620, 400, 100);
  play(5);
  expect([seen.draws, seen.built, seen.stage?.lane]).toEqual([2, 1, { start: 94, end: 506 }]);
  run.setActive(false);
  expect([timers.size, frames.size]).toEqual([0, 0]);
});

test('a stopped scene cannot be started or drawn again', () => {
  const { run, seen } = start();
  run.stop();
  run.setActive(true);
  run.setStrength('soft');
  run.setDensity('dense');
  play(3);
  expect([seen.draws, timers.size, frames.size]).toEqual([1, 0, 0]);
});

test('a stopped scene leaves no timer, frame or observer', () => {
  const { run, frame } = start();
  run.setActive(true);
  frame.clientWidth = 900;
  resized();
  run.stop();
  expect([timers.size, frames.size, observing]).toEqual([0, 0, false]);
});

test('the scene follows the composer and gets livelier while the agent works', () => {
  const { run, seen, composer } = start();
  expect(seen.stage?.ledge).toEqual({ start: 300, end: 700, top: 570 });
  run.setActive(true);
  run.setWorking(true);
  composer.rect = rect(400, 520, 400, 200);
  play(60);
  expect(seen.stage?.ledge?.top).toBe(470);
  expect(seen.stage?.liveliness).toBeGreaterThan(0.8);
  run.setWorking(false);
  play(120);
  expect(seen.stage?.liveliness).toBeLessThan(0.1);
});

test('a small resize keeps the scene, a large one builds it again', () => {
  const { seen, frame, canvas } = start();
  frame.clientWidth = 800;
  resized();
  play(1);
  expect([seen.built, seen.stage?.width, canvas.width]).toEqual([1, 800, 1200]);
  frame.clientWidth = 400;
  resized();
  play(1);
  expect(seen.built).toBe(2);
});
