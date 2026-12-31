import { expect, test } from 'bun:test';
import * as THREE from 'three';
import { canKick, MODEL_KINDS, type Frame } from './clips';
import {
  flightAt, LAPTOP_CLIPS, MIDDLE, placeInRow, RESTS_AT, thrownFrom, THROWS, tumbleAt, TUMBLES_FROM, type LaptopClip, type Throw,
} from './laptopMoves';
import { laptopScene, sceneAt } from './scenes';
import { reachOf } from './sceneReach.test-support';

const LAPTOP_CLIP_NAMES = Object.keys(LAPTOP_CLIPS).filter((name): name is LaptopClip => name in LAPTOP_CLIPS);
const lastOf = (clip: LaptopClip): number => LAPTOP_CLIPS[clip].frames - 1;
const movedBy = ({ left, right, top, bottom }: Frame, { x, y }: { x: number; y: number }): number[] => [left + x, right + x, top + y, bottom + y];
const LAST_FRAME_WITH_LAPTOP = 9;

for (const clip of LAPTOP_CLIP_NAMES) {
  test(`the laptop stays inside its picture: ${clip}`, () => {
    const { frame } = LAPTOP_CLIPS[clip];
    for (let index = 0; index <= lastOf(clip); index += 1) {
      const { left, right, top, bottom } = reachOf(laptopScene(clip, index));
      expect(left > frame.left && right < frame.right && top < frame.top && bottom > frame.bottom).toBe(true);
    }
  });
}

for (const how of THROWS) {
  test(`a laptop that is ${how} lands exactly as it will stand`, () => {
    const standing = movedBy(reachOf(laptopScene('terminal', 0)), { x: 0, y: 0 });
    const landed = movedBy(reachOf(laptopScene(how, lastOf(how))), flightAt(how, 0, { x: 0, y: 0 }, RESTS_AT, 1));
    landed.forEach((edge, i) => expect(edge).toBeCloseTo(standing[i], 3));
  });
}

for (const [clip, face] of [['terminalFalls', 'terminal'], ['goodFalls', 'good'], ['badFalls', 'bad']] as const) {
  test(`a laptop starts to fall exactly as it stood: ${face}`, () => {
    const standing = movedBy(reachOf(laptopScene(face, 0)), { x: 0, y: 0 });
    movedBy(reachOf(laptopScene(clip, 0)), TUMBLES_FROM).forEach((edge, i) => expect(edge).toBeCloseTo(standing[i], 3));
  });
}

const LID_IS_UPRIGHT = 0.17;

test('no part of a finished laptop rises once its lid is past upright, until it is out of sight', () => {
  const { frames, seconds } = LAPTOP_CLIPS.goodFalls;
  const tops = Array.from({ length: frames }, (_, index) => {
    const { moved, shut } = tumbleAt((index / (frames - 1)) * seconds);
    return { shut, top: reachOf(laptopScene('goodFalls', index)).top + moved.y };
  }).filter(({ shut }) => shut > LID_IS_UPRIGHT);
  expect(tops.flatMap(({ top }, index) => (index > 0 && top > tops[index - 1].top + 0.05 ? [index] : []))).toEqual([]);
  expect(tops[tops.length - 1].top).toBeLessThan(-60);
});

const laptopMiddleIn = (kind: (typeof MODEL_KINDS)[number], clip: 'toss' | 'kick'): THREE.Vector3 => {
  const scene = sceneAt({ kind, coat: 0, hasHat: false }, clip, LAST_FRAME_WITH_LAPTOP);
  scene.updateMatrixWorld(true);
  return new THREE.Vector3(0, MIDDLE.y, MIDDLE.z).applyMatrix4(scene.children[0].children[1].matrixWorld);
};

const LAST_PART_OF_THE_SWING = 5.722;
const gapIn = (kind: (typeof MODEL_KINDS)[number], how: Throw, clip: 'toss' | 'kick'): number => {
  const { x, y } = laptopMiddleIn(kind, clip);
  const from = thrownFrom(kind, how);
  return Math.hypot(x - from.x, y - from.y);
};

for (const kind of MODEL_KINDS) {
  test(`the thrown laptop leaves ${kind} from where it was held`, () => {
    expect(gapIn(kind, 'tossed', 'toss')).toBeCloseTo(LAST_PART_OF_THE_SWING, 2);
    if (canKick(kind)) expect(gapIn(kind, 'kicked', 'kick')).toBeLessThan(0.1);
  });
}

test('laptops past the third are tucked behind it, and more than two of them take no more room', () => {
  expect([0, 1, 2, 3, 4, 5].map((index) => placeInRow(index, 3))).toEqual([0, 30, 60, 66, 72, 72]);
  expect([0, 1, 2, 3].map((index) => placeInRow(index, 1))).toEqual([0, 6, 12, 12]);
});
