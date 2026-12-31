import * as THREE from 'three';
import { LAPTOP_Y, MIDDLE, PROP_SCALE } from './laptopMoves';
import { clamp, ease, lerp, through } from './motion';
import { vec } from './parts';

const RELEASE = 0.36;
const KICK = 0.33;

type Throw = { crouch: number; fling: number; grip: number; letGo: number; next: number };
export const throwAt = (u: number): Throw => ({
  crouch: ease(0.06, 0.2, u) * (1 - ease(0.22, 0.34, u)),
  fling: ease(0.22, 0.36, u) * (1 - ease(0.42, 0.62, u)),
  grip: ease(0, 0.1, u),
  letGo: ease(RELEASE, 0.6, u),
  next: ease(0.48, 0.82, u),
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
  };
};

const ABOUT = vec(0, MIDDLE.y, MIDDLE.z);
export const placeLaptop = (laptop: THREE.Group, middle: THREE.Vector3, turn: number, flip: number, squash = 0): void => {
  laptop.rotation.set(flip, turn, 0, 'YXZ');
  laptop.scale.set(PROP_SCALE * (1 + squash * 0.5), PROP_SCALE * (1 - squash), PROP_SCALE);
  laptop.position.copy(middle).sub(ABOUT.clone().multiplyScalar(PROP_SCALE).applyEuler(laptop.rotation));
  laptop.updateMatrixWorld(true);
};
const middleOf = (at: THREE.Vector3, turn: number) => at.clone().add(ABOUT.clone().multiplyScalar(PROP_SCALE).applyAxisAngle(vec(0, 1, 0), turn));

type Held = { u: number; ahead: (distance: number, y: number) => THREE.Vector3; facing: number };

export const setDownLaptop = (laptop: THREE.Group, { u, ahead, facing }: Held): void => {
  placeLaptop(laptop, middleOf(ahead(lerp(21, 25, ease(0, 0.16, u)), LAPTOP_Y), facing), facing, 0);
};

export const swingLaptop = (laptop: THREE.Group, { u, ahead, facing }: Held): void => {
  const held = (distance: number, y: number) => middleOf(ahead(distance, y), facing);
  const lowered = ease(0.06, 0.2, u);
  const swing = clamp((u - 0.2) / (RELEASE - 0.2)) ** 2;
  const middle = held(21, LAPTOP_Y).lerp(held(19.5, -12.5), lowered).lerp(held(28, -2), swing);
  placeLaptop(laptop, middle, facing, lowered * 0.22 - swing * 0.32);
};
