import * as THREE from 'three';
import { clamp, ease, lerp, through } from './motion';
import { vec } from './parts';
import { LAPTOP_Y, PROP_SCALE } from './work';

const REST = { at: vec(47, LAPTOP_Y, -6), turn: -0.22 };
const RELEASE = 0.36;
const LAND = 0.74;
const KICK = 0.33;
const MIDDLE = vec(0, 3.6, 4);

type Throw = { crouch: number; fling: number; grip: number; letGo: number; next: number; propOut: number };
export const throwAt = (u: number): Throw => ({
  crouch: ease(0.06, 0.2, u) * (1 - ease(0.22, 0.34, u)),
  fling: ease(0.22, 0.36, u) * (1 - ease(0.42, 0.62, u)),
  grip: ease(0, 0.1, u),
  letGo: ease(RELEASE, 0.6, u),
  next: ease(0.48, 0.82, u),
  propOut: ease(0.62, 0.9, u),
});

export type Kick = Throw & { swing: number; stretch: number; reach: number; step: number; lift: number; lean: number; twist: number; tip: number; arms: number };
export const kickAt = (u: number): Kick => {
  const swing = through(u, [[0, 0], [0.08, 0], [0.24, 1.05], [KICK, -0.8], [0.42, -1.2], [0.58, -0.35], [0.68, 0]]);
  const clearsFloor = 1 / Math.max(0.3, Math.cos(swing));
  return {
    crouch: 0,
    fling: 0,
    grip: 0,
    swing,
    stretch: Math.min(1 + (0.6 * Math.max(0, -swing)) / 1.4, clearsFloor),
    reach: Math.min(1 + (1.2 * Math.abs(swing)) / 1.2, clearsFloor),
    step: through(u, [[0, 0], [0.22, -2.4], [0.32, 0.6], [0.44, 2], [0.62, 0.8], [0.76, 0]]),
    lift: through(u, [[0, 0], [0.2, -0.8], [0.34, 0.5], [0.42, 1], [0.66, -0.7], [0.78, 0]]),
    lean: through(u, [[0, 0], [0.22, 0.15], [0.33, -0.14], [0.43, -0.32], [0.66, 0.06], [0.78, 0]]),
    twist: through(u, [[0, 0], [0.2, -0.24], [0.31, 0.06], [0.42, 0.2], [0.66, -0.03], [0.76, 0]]),
    tip: through(u, [[0, 0], [0.22, 0.05], [0.42, 0.1], [0.66, -0.02], [0.76, 0]]),
    arms: through(u, [[0, 0], [0.12, 0], [0.26, 0.7], [0.45, -1], [0.68, -0.1], [0.8, 0]]),
    letGo: ease(0.08, 0.22, u),
    next: ease(0.5, 0.82, u),
    propOut: ease(0.62, 0.9, u),
  };
};

const place = (laptop: THREE.Group, middle: THREE.Vector3, turn: number, flip: number, squash = 0): void => {
  laptop.rotation.set(flip, turn, 0, 'YXZ');
  laptop.scale.set(PROP_SCALE * (1 + squash * 0.5), PROP_SCALE * (1 - squash), PROP_SCALE);
  laptop.position.copy(middle).sub(MIDDLE.clone().multiplyScalar(PROP_SCALE).applyEuler(laptop.rotation));
  laptop.updateMatrixWorld(true);
};
const middleOf = (at: THREE.Vector3, turn: number) => at.clone().add(MIDDLE.clone().multiplyScalar(PROP_SCALE).applyAxisAngle(vec(0, 1, 0), turn));

type Flight = { u: number; ahead: (distance: number, y: number) => THREE.Vector3; facing: number };

export const kickLaptop = (laptop: THREE.Group, { u, ahead, facing }: Flight): void => {
  const ready = middleOf(ahead(lerp(21, 25, ease(0, 0.16, u)), LAPTOP_Y), facing);
  if (u < KICK) {
    place(laptop, ready, facing, 0);
    return;
  }
  const gone = Math.min(1, (u - KICK) / 0.46);
  const along = 1 - (1 - gone) ** 2;
  const first = Math.min(1, gone / 0.55);
  const second = clamp((gone - 0.55) / 0.3);
  const landed = Math.sin(clamp((gone - 0.53) / 0.1) * Math.PI) * 0.14;
  const middle = ready.lerp(middleOf(REST.at, REST.turn), along);
  middle.y += 28 * first * (1 - first) + 9 * second * (1 - second) - landed * 4;
  place(laptop, middle, lerp(facing, REST.turn + Math.PI * 2, lerp(ease(0, 1, gone), along, 0.35)), Math.sin(first * Math.PI) * 0.3, landed);
};

const squashAfterLanding = (after: number): number => {
  if (after < 0.12) return Math.sin((after / 0.12) * Math.PI) * 0.2;
  return after > 0.62 && after < 0.85 ? Math.sin(((after - 0.62) / 0.23) * Math.PI) * 0.07 : 0;
};
export const flyLaptop = (laptop: THREE.Group, { u, ahead, facing }: Flight): void => {
  const held = (distance: number, y: number) => middleOf(ahead(distance, y), facing);
  const high = held(28, -2);
  if (u < RELEASE) {
    const lowered = ease(0.06, 0.2, u);
    const swing = clamp((u - 0.2) / (RELEASE - 0.2)) ** 2;
    const middle = held(21, LAPTOP_Y).lerp(held(19.5, -12.5), lowered).lerp(high, swing);
    place(laptop, middle, facing, lowered * 0.22 - swing * 0.32);
    return;
  }
  const rest = middleOf(REST.at, REST.turn);
  const fall = Math.min(1, (u - RELEASE) / (LAND - RELEASE));
  if (fall < 1) {
    const middle = high.lerp(rest, fall);
    middle.y += 4 * 17 * fall * (1 - fall);
    place(laptop, middle, lerp(facing, REST.turn, ease(0, 0.8, fall)), lerp(-0.1, -Math.PI * 2, fall));
    return;
  }
  const after = (u - LAND) / (1 - LAND);
  const hop = after < 0.12 ? 0 : Math.max(0, Math.sin(Math.min(1, (after - 0.12) / 0.5) * Math.PI));
  const squash = squashAfterLanding(after);
  rest.y += hop * 3 - squash * 5;
  place(laptop, rest, REST.turn + hop * 0.12, 0, squash);
};
