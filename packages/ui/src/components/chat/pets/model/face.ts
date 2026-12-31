import * as THREE from 'three';
import { flat, group, INK, vec, type Color } from './parts';
import { line, spot, type Surface } from './surfaces';

export type SheetPoint = (u: number, v: number) => THREE.Vector3;

export type Mood = {
  eyes?: 'happy' | 'shut' | 'cross';
  mouth?: 'open';
  ink?: string;
  isFaceless?: boolean;
  wilt?: number;
  since?: number;
  fallenSheet?: (hanging: SheetPoint) => SheetPoint;
};

export type Now = { t: number; blink: number; mood: Mood; hasHat: boolean };

const BLINK = 0.12;
export const nowAt = (t: number, mood: Mood = {}, hasHat = false): Now => ({ t, blink: t > 0.9 && t < 0.95 ? BLINK : 1, mood, hasHat });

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
  cross: [[[-0.95, 0.95], [0, 0], [0.95, -0.95]], [[-0.95, -0.95], [0, 0], [0.95, 0.95]]],
};
const RADIUS = 2.35;

export const eyes = (surface: Surface, xs: readonly number[], y: number, { blink, mood }: Now, radius = RADIUS, iris?: string): THREE.Group => group(...xs.flatMap((x) => {
  if (mood.eyes) {
    const facing = new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), surface(x, y).normal);
    return DRAWN_EYES[mood.eyes].map((points) => new EyePart(facing, line(surface, points.map(([dx, dy]) => [x + dx * radius, y + dy * radius] as const), 0.5, flat(mood.ink ?? INK), 0.3)));
  }
  const size = radius / RADIUS;
  const pupil = spot(surface, x, y, [radius, radius * 1.33 * blink, 0.7], flat(INK));
  const facing = pupil.quaternion.clone();
  if (blink <= 0.5) return [new EyePart(facing, pupil)];
  const glint = iris
    ? spot(surface, x + 0.4 * size, y + 1.3 * size, [0.72 * size, 0.72 * size, 0.25], flat('#ffffff'), 1.15)
    : spot(surface, x + 0.7 * size, y + 1.15 * size, [0.88 * size, 0.88 * size, 0.25], flat('#ffffff'), 0.72);
  const colored = iris ? [
    spot(surface, x, y - 0.1, [radius * 0.87, radius * 1.18, 0.5], flat(iris), 0.55),
    spot(surface, x - Math.sign(x) * 0.2, y + radius * 0.24, [radius * 0.72, radius * 0.9, 0.3], flat(INK), 0.9),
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
