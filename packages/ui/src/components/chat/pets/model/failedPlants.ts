import * as THREE from 'three';
import type { Bend } from './bending';
import { FLOOR, type ModelLook } from './clips';
import { beside, between, figure, reachOut, seatOf, squash, STILL } from './figure';
import { fallingHat, type Landing } from './hat';
import type { Leg } from './look';
import { clamp, ease, through } from './motion';
import { ball, flat, group, NO_SHADOW, vec, type Color, type Triple } from './parts';

export const airborne = (s: number, from: number, lasts: number): number | null => {
  const age = (s - from) / lasts;
  return age > 0 && age < 1 ? age : null;
};
export const puff = (at: THREE.Vector3, size: number, color: Color, opacity: number): THREE.Object3D[] =>
  (size > 0.05 && opacity > 0.02 ? [ball([size, size, size], flat(color, opacity), at, NO_SHADOW)] : []);

const WITHERED = new THREE.Color('#8a7a5c');
const legsOut = (share: number) => (leg: Leg): void => { leg.rotation.set(-1.25 * share, 0, leg.side * 0.22 * share); };

type HatRest = { at: Triple; lean: number };
type Wilting = { warp?: (wilt: number) => Bend; shed?: (s: number) => THREE.Object3D[]; hatRest?: HatRest; hatLands?: Landing };
const drawWilted = ({ warp, shed, hatRest, hatLands }: Wilting = {}) => (pet: ModelLook, s: number): THREE.Group => {
  const wilt = ease(0.2, 1.5, s);
  const sat = ease(0.12, 0.42, s);
  const seat = seatOf(pet.kind);
  const look = figure(pet, 0.1, {
    mood: { eyes: s > 0.12 ? 'cross' : undefined, wilt, since: s }, life: STILL, legs: legsOut(sat), dull: wilt * 0.5, dye: WITHERED, warp: warp?.(wilt),
    isHatOff: hatLands !== undefined,
    moveHat: (hat) => {
      if (!hatRest) return;
      const sinks = ease(1, 1.7, s);
      hat.position.lerp(vec(...hatRest.at), sinks);
      hat.rotation.z = hatRest.lean * sinks;
    },
  });
  const tall = through(s, [[0.3, 1], [0.44, 0.88], [0.62, 1.03], [0.8, 1]]);
  look.group.position.y = seat * sat;
  squash(look, 1 + (1 - tall) * 0.6, tall);
  const root = group(look.group);
  reachOut(root, look, between(beside(look), (side) => vec(side * (look.shoulder.x + 4.4), FLOOR - seat + 2, 7), sat));
  if (hatLands && pet.hasHat) root.add(fallingHat(pet.kind, s, hatLands));
  if (shed) root.add(group(...shed(s)));
  return root;
};

const slump = (wilt: number): Bend => (p) => {
  const h = clamp((p.y + 13.6) / 28);
  return vec(p.x * (1 + 0.14 * wilt * (1 - h * 0.6)) + 8 * wilt * h * h, p.y - (p.y + 13.6) * wilt * (0.2 + 0.12 * h), p.z * (1 + 0.1 * wilt));
};

const spores = (s: number): THREE.Object3D[] => Array.from({ length: 12 }, (_, i) => {
  const age = airborne(s, 0.55 + (i % 3) * 0.09, 1.7);
  if (age === null) return [];
  const spread = 1 - (1 - age) ** 3;
  return puff(vec((i - 5.5) * 2.6 * (0.7 + spread * 0.9), spread * (7 + ((i * 5) % 8)) - age * age * 6, 12 + (i % 4) * 2), i % 2 ? 0.9 : 1.3, '#e2cfa6', 0.85 * (1 - age));
}).flat();

export const drawWithered = {
  sprout: drawWilted(),
  monstera: drawWilted({ hatRest: { at: [0.6, 15, -1], lean: -0.08 } }),
  snakePlant: drawWilted({ hatRest: { at: [0.6, 11, 0.6], lean: 0.06 } }),
  succulent: drawWilted({ hatLands: { at: [28.6, -16.4, -8.6], lean: -0.1, letsGo: 0.05, pop: 56, clearAfter: 0.06 } }),
  bonsai: drawWilted({ hatRest: { at: [4.6, 19.6, -0.6], lean: -0.16 } }),
};
export const drawSporing = drawWilted({ shed: spores, hatRest: { at: [3, 21.2, -1.4], lean: -0.13 } });
export const drawSlumped = drawWilted({ warp: slump });
