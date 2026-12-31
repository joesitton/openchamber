import { afterEach, beforeEach, expect, test } from 'bun:test';

import { createScene as aurora } from './aurora';
import { createScene as constellations } from './constellations';
import { createScene as fireflies } from './fireflies';
import { createScene as galaxy } from './galaxy';
import { createScene as gravity } from './gravity';
import { createScene as leaves } from './leaves';
import { createScene as rain } from './rain';
import type { SceneFactory, SceneStage } from './scene';
import { fadeStops, shownAt } from './sceneFade';
import { CHAT_SCENE_IDS, hasDensity, type ChatSceneId } from './sceneIds';
import { createScene as snow } from './snow';

const SCENES = { snow, rain, gravity, galaxy, aurora, constellations, fireflies, leaves } satisfies Record<ChatSceneId, SceneFactory>;

/** A 2D context that remembers every call and every value it was given. */
const recorder = () => {
  const calls: { name: string; args: number[] }[] = [];
  const fake = new Proxy({}, {
    get: (_, name) => (...args: number[]) => {
      calls.push({ name: String(name), args });
      return { addColorStop: () => {} };
    },
    set: (_, name, value) => {
      calls.push({ name: String(name), args: [value] });
      return true;
    },
  });
  // SAFETY: the proxy answers every method and property a scene uses.
  const context = fake as CanvasRenderingContext2D;
  return { calls, context };
};

const isBroken = (value: number) => Number.isNaN(value) || value === Infinity || value === -Infinity;

const stageOf = (overrides: Partial<SceneStage> = {}): SceneStage => ({
  width: 1200, height: 800, dark: true, liveliness: 0, density: 1, pointer: null,
  lane: { start: 300, end: 900 }, ledge: { start: 306, end: 894, top: 680 }, ...overrides,
});

const realDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
beforeEach(() => {
  const createElement = () => ({ width: 0, height: 0, getContext: () => recorder().context });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement } });
});
afterEach(() => {
  if (realDocument) Object.defineProperty(globalThis, 'document', realDocument);
  else Reflect.deleteProperty(globalThis, 'document');
});

for (const [id, createScene] of Object.entries(SCENES)) {
  test(`${id} keeps drawing finite shapes through work, a send, a resize and a missing composer`, () => {
    const stage = stageOf();
    const scene = createScene(stage);
    const run = (steps: number) => { for (let i = 0; i < steps; i++) scene.step(0.033); };
    run(300);
    stage.liveliness = 1;
    stage.pointer = { x: 200, y: 200 };
    scene.react();
    run(300);
    Object.assign(stage, { width: 700, height: 500, lane: { start: 0, end: 700 }, ledge: { start: 12, end: 688, top: 390 } });
    run(300);
    stage.ledge = null;
    scene.react();
    run(300);

    const { calls, context } = recorder();
    scene.draw(context);
    scene.drawOnLedge?.(context);
    expect(calls.length).toBeGreaterThan(20);
    expect(calls.filter(({ args }) => args.some(isBroken))).toEqual([]);
    const radii = calls.filter(({ name }) => name === 'arc' || name === 'ellipse').flatMap(({ name, args }) => (name === 'arc' ? [args[2]] : [args[2], args[3]]));
    expect(radii.filter((radius) => radius < 0)).toEqual([]);
  });
}

test('snow piles up on the composer and a send shakes it off', () => {
  const stage = stageOf();
  const scene = snow(stage);
  const highest = () => {
    const { calls, context } = recorder();
    scene.drawOnLedge?.(context);
    return Math.min(...calls.filter(({ name }) => name === 'lineTo').map(({ args }) => args[1]));
  };
  for (let i = 0; i < 1800; i++) scene.step(0.033);
  expect(highest()).toBeLessThan(680 - 1);
  scene.react();
  expect(highest()).toBe(680 + 1);
});

test('rain splashes on the composer', () => {
  const scene = rain(stageOf());
  for (let i = 0; i < 120; i++) scene.step(0.033);
  const { calls, context } = recorder();
  scene.drawOnLedge?.(context);
  expect(calls.filter(({ name }) => name === 'ellipse').length).toBeGreaterThan(0);
});

test('the fade dips behind the text and returns beside it', () => {
  expect(fadeStops(1000, { start: 300, end: 700 }, shownAt('normal', true))).toEqual([
    { at: 0.254, shown: 1 }, { at: 0.3, shown: 0.13 }, { at: 0.7, shown: 0.13 }, { at: 0.746, shown: 1 },
  ]);
});

test('text that reaches an edge of the chat is dimmed up to that edge', () => {
  expect(new Set(fadeStops(600, { start: 6, end: 594 }, shownAt('normal', true)).map(({ shown }) => shown))).toEqual(new Set([0.13]));
  expect(fadeStops(1000, { start: 720, end: 1000 }, shownAt('softer', false)).map(({ shown }) => shown)).toEqual([0.25, 0.04, 0.04]);
});

for (const id of CHAT_SCENE_IDS) {
  test(`density ${hasDensity(id) ? 'changes' : 'does not change'} how much ${id} draws`, () => {
    const drawn = (density: number) => {
      const { calls, context } = recorder();
      SCENES[id](stageOf({ density })).draw(context);
      return calls.length;
    };
    if (hasDensity(id)) expect([drawn(0.5) < drawn(1), drawn(1) < drawn(1.8)]).toEqual([true, true]);
    else expect(drawn(0.5)).toBe(drawn(1.8));
  });
}
