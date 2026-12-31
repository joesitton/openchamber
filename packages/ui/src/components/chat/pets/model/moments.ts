import * as THREE from 'three';
import { FLOOR, type ModelLook } from './clips';
import { bareheaded, beside, between, figure, raised, reachOut, seatOf, squash } from './figure';
import { ease, through, wave } from './motion';
import { ball, flat, group, mesh, NO_SHADOW, toon, tube, vec, type Color } from './parts';

export type DrawMoment = (pet: ModelLook, s: number, t: number) => THREE.Group;

const RAISED_BEND = (side: number) => vec(side * 4, -4, 2);

export const drawDone: DrawMoment = (pet, s, t) => {
  const look = figure(pet, t, { mood: { eyes: 'happy' } });
  const glad = s > 1.35 ? Math.sin(((s - 1.35) / 1.65) * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5 : 0;
  const tall = through(s, [[0, 1], [0.15, 0.82], [0.4, 1.07], [0.62, 0.84], [0.84, 1.03], [1.03, 0.92], [1.2, 1.01], [1.35, 1]]) - glad * 0.035;
  squash(look, 1 + (1 - tall) * 0.6, tall, through(s, [[0, 0], [0.13, 0], [0.4, 12], [0.6, 0], [0.84, 5], [1.02, 0]]));
  const root = group(look.group);
  reachOut(root, look, between(beside(look), raised(look, wave(s, 1.2) * 1.2), ease(0.12, 0.34, s)), { bend: RAISED_BEND, isOpen: s > 0.22 });
  return root;
};

export const drawCatch: DrawMoment = (pet, _, t) => {
  const look = figure(pet, t, { mood: { eyes: 'happy' } });
  const root = group(look.group);
  reachOut(root, look, raised(look, wave(t, 3) * 1.2), { bend: RAISED_BEND, isOpen: true });
  return root;
};

const NAP_S = 4.4;
export const drawAsleep: DrawMoment = (pet, s) => {
  const breath = wave(s / NAP_S);
  const look = figure(pet, 0.1 + 0.04 * breath, {
    mood: { eyes: 'shut' }, down: 0.3 + breath * 0.02, dull: 0.42, life: { pitch: 0, roll: 0, breath: 1 + breath * 0.022 },
    legs: (leg) => { leg.scale.y = 0.45; },
  });
  const seat = seatOf(pet.kind);
  look.group.position.y = seat;
  const root = group(look.group);
  reachOut(root, look, (side) => vec(side * 6.4, FLOOR - seat + 2, 13), { bend: (side) => vec(side * 3, 0, 2) });
  return root;
};

const signPlate = (radius: number, depth: number, color: Color) => {
  const made = mesh(new THREE.CylinderGeometry(radius, radius, depth, 8), toon(color));
  made.rotation.set(Math.PI / 2, Math.PI / 8, 0);
  return made;
};
const stopSign = (): THREE.Group => {
  const front = signPlate(6.9, 1.3, '#c8463c');
  const sign = group(signPlate(7.9, 1, '#ffffff'), front, mesh(new THREE.BoxGeometry(7.6, 2.3, 0.4).translate(0, 0, 0.8), flat('#ffffff')));
  sign.position.set(0, 17, 0.8);
  return group(tube([vec(0, -7, 0), vec(0, 13, 0)], 0.75, toon('#a39d92')), sign);
};
export const drawStop: DrawMoment = (pet, s, t) => {
  const look = figure(pet, t);
  const root = group(look.group);
  const swing = through(s % 4, [[0, 0], [0.32, -0.26], [0.72, 0.22], [1.12, -0.26], [1.52, 0.22], [1.92, -0.26], [2.4, 0], [4, 0]]);
  const held = vec(look.shoulder.x + 11.5 - swing * 7, look.shoulder.y + 7, 7);
  reachOut(root, look, (side) => (side > 0 ? held.clone() : beside(look)(side)), { bend: (side) => (side > 0 ? vec(3, -4, 2) : vec(-1.6, 1.6, 0)) });
  const sign = stopSign();
  sign.position.copy(held).applyMatrix4(look.group.matrixWorld);
  sign.rotation.z = swing;
  root.add(sign);
  return root;
};

const HANGING_LEG = 1.5;
export const drawQueued: DrawMoment = (pet, s, t) => {
  const look = figure(pet, t, {
    aside: through(s, [[0, 0], [2.4, 0], [3.2, 0.34], [4.6, 0.34], [5.4, 0], [6, 0]]), down: 0.05,
    life: { pitch: 0, roll: 0, breath: 1 + wave(t) * 0.012 },
    legs: (leg, { hang = HANGING_LEG }) => {
      const swing = wave(s / 3, 1, leg.side > 0 ? 0.5 : 0);
      leg.scale.y = hang;
      leg.rotation.set(-0.12 + swing * 0.34, 0, swing * 0.1);
    },
  });
  const root = group(look.group);
  if (look.floats) {
    look.group.position.y = seatOf(pet.kind) * 0.6 + wave(s / 3) * 1.1;
    reachOut(root, look, beside(look));
    return root;
  }
  const seat = seatOf(pet.kind) - 0.2;
  look.group.position.y = seat;
  reachOut(root, look, (side) => vec(side * (look.shoulder.x + 3.6), FLOOR - seat + 2, 6), { bend: (side) => vec(side * 2.4, 0.6, 0) });
  return root;
};

const dust = (age: number): THREE.Object3D[] => {
  if (age <= 0 || age >= 1) return [];
  const out = 1 - (1 - age) ** 2;
  return [-1, 1].flatMap((side) => [[17, 1.6, 2.7], [21, 4.4, 1.9]].map(([far, up, size]) => {
    const radius = size * (1 - age) ** 0.7;
    return ball([radius, radius, radius], toon('#c9c6bf'), vec(side * (10 + (far - 6) * out), FLOOR + 1.6 + up * out, 4), NO_SHADOW);
  }));
};
const TOUCHES_DOWN = 0.34;
const FALLS_FROM = 66;
export const drawArrives: DrawMoment = (pet, s, t) => {
  const p = Math.min(1, s / TOUCHES_DOWN);
  const look = figure(pet, t, { mood: s < 0.5 ? { mouth: 'open' } : {}, legs: (leg) => { leg.rotation.x = -0.25 * (1 - ease(0.3, 0.4, s)); } });
  const tall = through(s, [[0, 1.08], [0.34, 1.08], [0.42, 0.76], [0.58, 1.05], [0.74, 0.95], [0.9, 1]]);
  squash(look, 1 + (1 - tall) * 0.65, tall, s < TOUCHES_DOWN ? FALLS_FROM * (1 - p * p) : through(s, [[0.44, 0], [0.57, 3.4], [0.72, 0]]));
  const root = group(look.group);
  reachOut(root, look, between(raised(look), beside(look), ease(0.36, 0.7, s)), { bend: (side) => vec(side * 3, -1, 1) });
  root.add(group(...dust((s - TOUCHES_DOWN) / 0.6)));
  return root;
};

const HANGS_FROM = 14;
const SWINGS_PER_LOOP = 2;
const SWING = 0.11;
export const drawHeld: DrawMoment = (pet, _, t) => {
  const swing = SWING * wave(t, SWINGS_PER_LOOP);
  const look = figure(pet, t, {
    mood: { mouth: 'open' }, life: { pitch: 0, roll: 0, breath: 1.04 },
    legs: (leg) => {
      leg.scale.y = 1.3;
      leg.rotation.set(swing * 0.5, 0, -swing * 1.3);
    },
  });
  look.group.rotation.z = swing;
  look.group.position.set(Math.sin(swing) * HANGS_FROM, HANGS_FROM * (1 - Math.cos(swing)), 0);
  const root = group(look.group);
  reachOut(root, look, (side) => vec(side * (look.shoulder.x + 2.6) - swing * 9, look.shoulder.y - 8.5, 4));
  return root;
};

const HELPER_SCALE = 0.42;
const HELPER_X = 30;
const littleOne = (pet: ModelLook, side: number, s: number, t: number): THREE.Group => {
  const beat = (s / 1.9 + (side > 0 ? 0.45 : 0)) % 1;
  const look = figure(bareheaded(pet), (t + 0.3) % 1);
  const tall = through(beat, [[0, 1], [0.08, 0.84], [0.18, 1.08], [0.27, 0.88], [0.36, 1]]);
  squash(look, 1 + (1 - tall) * 0.6, tall, through(beat, [[0.08, 0], [0.18, 14], [0.27, 0]]));
  const little = group(look.group);
  reachOut(little, look, beside(look));
  little.scale.setScalar(HELPER_SCALE);
  little.position.set(side * HELPER_X, FLOOR * (1 - HELPER_SCALE), 6);
  return little;
};
const LOOKS = 0.32;
const LOOKS_AT_ONE = [[0, LOOKS], [1.5, LOOKS], [2, 0], [3.4, 0], [3.8, LOOKS]] as const;
const LOOKS_AT_BOTH = [[0, -LOOKS], [1.5, -LOOKS], [2, LOOKS], [3.4, LOOKS], [3.8, -LOOKS]] as const;
export const drawHelpers = (sides: readonly number[]): DrawMoment => (pet, s, t) => {
  const parent = figure(pet, t, { aside: through(s, sides.length > 1 ? LOOKS_AT_BOTH : LOOKS_AT_ONE), down: 0.12 });
  const root = group(parent.group);
  reachOut(root, parent, beside(parent));
  for (const side of sides) root.add(littleOne(pet, side, s, t));
  return root;
};
