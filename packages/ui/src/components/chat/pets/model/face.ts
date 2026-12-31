import * as THREE from 'three';
import { flat, group, INK, vec, type Color } from './parts';
import { line, spot, type Surface } from './surfaces';

export type SheetPoint = (u: number, v: number) => THREE.Vector3;

export type Mood = {
  eyes?: 'happy' | 'shut' | 'cross' | 'blink';
  isHalfShut?: boolean;
  mouth?: 'open';
  ink?: string;
  isFaceless?: boolean;
  wilt?: number;
  since?: number;
  fallenSheet?: (hanging: SheetPoint) => SheetPoint;
};

export type Now = { t: number; blink: number; mood: Mood; hasHat: boolean };

const OPEN: Mood = {};
const HALF_SHUT: Mood = { isHalfShut: true };
const SHUT: Mood = { eyes: 'blink' };
export const BLINK: readonly Mood[] = [OPEN, HALF_SHUT, SHUT, SHUT, HALF_SHUT, OPEN];
const lidsAt = (t: number): Mood => {
  if (t > 0.93 && t < 0.965) return SHUT;
  return t > 0.905 && t < 0.99 ? HALF_SHUT : OPEN;
};
export const nowAt = (t: number, given: Mood = {}, hasHat = false): Now => {
  const mood = given.eyes ? given : { ...lidsAt(t), ...given };
  return { t, blink: mood.isHalfShut ? 0.5 : 1, mood, hasHat };
};
export const lidDrop = (radius: number, blink: number): number => radius * 0.8 * (1 - blink);

export class EyePart extends THREE.Group {
  readonly facing: THREE.Quaternion;

  constructor(facing: THREE.Quaternion, part: THREE.Object3D) {
    super();
    this.facing = facing;
    this.add(part);
  }
}

const DRAWN_EYES = {
  happy: [[[-1.1, -0.5], [-0.55, 0.5], [0, 0.85], [0.55, 0.5], [1.1, -0.5]]],
  shut: [[[-1.1, 0.3], [-0.55, -0.35], [0, -0.55], [0.55, -0.35], [1.1, 0.3]]],
  blink: [[[-1.1, -0.12], [-0.55, -0.26], [0, -0.31], [0.55, -0.26], [1.1, -0.12]]],
  cross: [[[-0.95, 0.95], [0, 0], [0.95, -0.95]], [[-0.95, -0.95], [0, 0], [0.95, 0.95]]],
};
const RADIUS = 2.35;
type EyeForm = { height: number; pupil: readonly [wide: number, tall: number]; up: number };
export const OVAL_EYES: EyeForm = { height: 1.33, pupil: [0.72, 0.9], up: 0.24 };
export const ROUND_EYES: EyeForm = { height: 1.06, pupil: [0.64, 0.68], up: 0.12 };

export const eyes = (surface: Surface, xs: readonly number[], y: number, { blink, mood }: Now, radius = RADIUS, iris?: string, { pupil: [wide, tall], up, height }: EyeForm = OVAL_EYES): THREE.Group => group(...xs.flatMap((x) => {
  if (mood.eyes) {
    const facing = new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), surface(x, y).normal);
    return DRAWN_EYES[mood.eyes].map((points) => new EyePart(facing, line(surface, points.map(([dx, dy]) => [x + dx * radius, y + dy * radius] as const), 0.5, flat(mood.ink ?? INK), 0.3)));
  }
  const size = radius / RADIUS;
  const low = y - lidDrop(radius, blink);
  const pupil = spot(surface, x, low, [radius, radius * height * blink, 0.7], flat(INK));
  const facing = pupil.quaternion.clone();
  if (blink < 1) return [pupil, ...(iris ? [
    spot(surface, x, low - 0.1, [radius * 0.87, radius * height * 0.887 * blink, 0.5], flat(iris), 0.55),
    spot(surface, x - Math.sign(x) * 0.2, low + radius * 0.12, [radius * wide, radius * tall * blink, 0.3], flat(INK), 0.9),
  ] : [])].map((part) => new EyePart(facing, part));
  const glint = iris
    ? spot(surface, x + 0.4 * size, y + 1.3 * size, [0.72 * size, 0.72 * size, 0.25], flat('#ffffff'), 1.15)
    : spot(surface, x + 0.7 * size, y + 1.15 * size, [0.88 * size, 0.88 * size, 0.25], flat('#ffffff'), 0.72);
  const colored = iris ? [
    spot(surface, x, y - 0.1, [radius * 0.87, radius * height * 0.887, 0.5], flat(iris), 0.55),
    spot(surface, x - Math.sign(x) * 0.2, y + radius * up, [radius * wide, radius * tall, 0.3], flat(INK), 0.9),
  ] : [];
  return [pupil, ...colored, glint].map((part) => new EyePart(facing, part));
}));

export const cheeks = (surface: Surface, x: number, y: number, color: Color = '#e0526a'): THREE.Group =>
  group(...[-1, 1].map((side) => spot(surface, side * x, y, [2.2, 1.45, 0.3], flat(color, 0.4))));

const openMouth = (surface: Surface, y: number) => spot(surface, 0, y - 0.6, [1.8, 2.2, 0.5], flat('#5b2630'), 0.2);

export const wMouth = (surface: Surface, y: number, mood: Mood): THREE.Object3D => (mood.mouth === 'open'
  ? openMouth(surface, y)
  : line(surface, [[-2.2, y + 0.4], [-1.1, y - 0.4], [0, y + 0.4], [1.1, y - 0.4], [2.2, y + 0.4]], 0.42, flat(mood.ink ?? INK), 0.15));

export const smile = (surface: Surface, y: number, width: number, drop: number, mood: Mood, radius = 0.5): THREE.Object3D => (mood.mouth === 'open'
  ? openMouth(surface, y)
  : line(surface, [-1, -0.5, 0, 0.5, 1].map((t) => [t * width, y - drop * (1 - t * t)] as const), radius, flat(INK), 0.15));
