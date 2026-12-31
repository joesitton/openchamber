import { expect, test } from 'bun:test';
import * as THREE from 'three';
import { canKick, CLIPS, FLOOR, headTop, MODEL_KINDS, secondsAt, type ClipName, type ModelKind } from './clips';
import { eachLeg, NEAR_LEG } from './look';
import { through } from './motion';
import { sceneAt } from './scenes';
import { eachVertex, reachOf } from './sceneReach.test-support';

const petIn = (kind: ModelKind, clip: ClipName, index: number): THREE.Group => sceneAt({ kind, coat: 0, hasHat: false }, clip, index);

const verticesOf = (root: THREE.Object3D): number[] => {
  const all: number[] = [];
  eachVertex(root, ({ x, y, z }) => all.push(x, y, z));
  return all;
};
const farthestApart = (a: readonly number[], b: readonly number[]): number => a.reduce((far, value, i) => Math.max(far, Math.abs(value - b[i])), 0);

const LOOPS: ReadonlyArray<readonly [ClipName, ModelKind]> = [
  ['stand', 'cat'], ['read', 'wisp'], ['find', 'penguin'], ['edit', 'cloud'], ['term', 'frog'], ['needs', 'droplet'], ['asleep', 'dog'], ['stop', 'ghost'],
  ['queued', 'sprout'], ['held', 'cat'], ['helpers1', 'chick'], ['helpers2', 'hammerhead'], ['aim', 'bunny'], ['catch', 'penguin'],
];

const FAR_BELOW_A_PIXEL = 0.02;
const DEEPEST_TOES = 1.5;
const LEAF_SWAY = 2;

test('every looping clip has a case below', () => {
  const looping = Object.entries(CLIPS).filter(([, clip]) => clip.loops).map(([name]) => name);
  expect(LOOPS.map(([name]) => String(name)).sort()).toEqual(looping.sort());
});

for (const [clip, kind] of LOOPS) {
  test(`${clip} comes round to where it began`, () => {
    const [first, past] = [0, CLIPS[clip].frames].map((index) => verticesOf(petIn(kind, clip, index)));
    expect(past.length).toBe(first.length);
    expect(farthestApart(first, past)).toBeLessThan(FAR_BELOW_A_PIXEL);
  });
}

test('a clip that plays once ends on its last moment', () => {
  for (const clip of [CLIPS.done, CLIPS.failed, CLIPS.arrives, CLIPS.kick]) expect(secondsAt(clip, clip.frames - 1)).toBeCloseTo(clip.seconds, 9);
});

test('a resting pet blinks out of its resting picture and back into it', () => {
  for (const kind of ['cat', 'frog', 'alligator', 'ghost'] as const) {
    const resting = verticesOf(petIn(kind, 'stand', 0));
    const blinking = Array.from({ length: CLIPS.blink.frames }, (_, index) => verticesOf(petIn(kind, 'blink', index)));
    const isResting = (vertices: readonly number[]) => vertices.length === resting.length && farthestApart(vertices, resting) === 0;
    expect(blinking.map(isResting)).toEqual([true, false, false, false, false, true]);
  }
});

const lowestIn = (kind: ModelKind, clip: ClipName, index: number): number => {
  const scene = petIn(kind, clip, index);
  scene.rotation.x = 0;
  return reachOf(scene).bottom;
};

for (const kind of MODEL_KINDS) {
  test(`${kind} stands on the floor and not in it`, () => {
    for (const [clip, index] of [['stand', 13], ['read', 30], ['needs', 40]] as const) {
      const low = lowestIn(kind, clip, index);
      expect(low).toBeGreaterThan(FLOOR - DEEPEST_TOES);
      if (canKick(kind)) expect(low).toBeLessThan(FLOOR + 0.6);
    }
  });

  test(`${kind} is as tall as its head top says`, () => {
    const { top } = reachOf(petIn(kind, 'stand', 6));
    expect(top).toBeLessThan(headTop(kind) + 0.1);
    expect(top).toBeGreaterThan(headTop(kind) - LEAF_SWAY);
  });
}

const legsIn = (scene: THREE.Group): Map<number, THREE.Matrix4> => {
  scene.updateMatrixWorld(true);
  const legs = new Map<number, THREE.Matrix4>();
  eachLeg(scene, (leg) => legs.set(leg.side, leg.matrixWorld.clone()));
  return legs;
};
const FOOT = new THREE.Vector3(0, -7, 1);
const footOf = (scene: THREE.Group, isNear: boolean): THREE.Vector3 => {
  const leg = [...legsIn(scene)].find(([side]) => (side === NEAR_LEG) === isNear);
  if (!leg) throw new Error('This pet has no such leg');
  return FOOT.clone().applyMatrix4(leg[1]);
};

for (const kind of ['cat', 'chick', 'frog', 'axolotl', 'bonsai', 'droplet'] as const) {
  test(`${kind} kicks with one foot and stands on the other until it turns back`, () => {
    const start = petIn(kind, 'kick', 0);
    const [planted, kicking] = [footOf(start, false), footOf(start, true)];
    for (const index of [4, 7, 9, 11, 13]) expect(footOf(petIn(kind, 'kick', index), false).distanceTo(planted)).toBeLessThan(0.01);
    expect(footOf(petIn(kind, 'kick', 9), true).distanceTo(kicking)).toBeGreaterThan(4);
  });
}

test('only pets with feet kick', () => {
  expect(MODEL_KINDS.filter((kind) => !canKick(kind))).toEqual(['hammerhead', 'ghost', 'wisp', 'cloud']);
});

test('a path of keys passes through each key and never overshoots', () => {
  const keys = [[0, 1], [0.2, 0.8], [0.5, 1.1], [1, 1]] as const;
  for (const [at, value] of keys) expect(through(at, keys)).toBeCloseTo(value, 9);
  for (let at = -0.5; at < 1.5; at += 0.01) {
    expect(through(at, keys)).toBeGreaterThanOrEqual(0.8 - 1e-9);
    expect(through(at, keys)).toBeLessThanOrEqual(1.1 + 1e-9);
  }
});
