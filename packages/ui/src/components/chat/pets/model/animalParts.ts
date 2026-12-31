import * as THREE from 'three';
import { EyePart, lidDrop, OVAL_EYES, wMouth, type Mood, type Now } from './face';
import { ball, flat, group, mesh, NO_CAST, NO_SHADOW, surfaceOf, toon, tube, uncast, vec, type Color, type Solid, type Triple } from './parts';
import { blobMeshes, blobs, spot, type Blob, type Surface } from './surfaces';

export const ROUND: Triple = [14.6, 13, 12.8];

const EAR_CELLS = 28;
type Ear = { width: number; height: number; back: number; hollow: number; outside: Color; inside: Color; outlineAt?: (v: number) => number };
export const cuppedEar = ({ width, height, back, hollow, outside, inside, outlineAt = (v) => (1 - v) ** 0.68 }: Ear): THREE.Group => {
  const sheet = (depth: number, color: Color, reach: number, top: number, shadows?: typeof NO_SHADOW) => {
    const position: number[] = [];
    const index: number[] = [];
    for (let row = 0; row <= EAR_CELLS; row += 1) for (let column = 0; column <= EAR_CELLS; column += 1) {
      const v = row / EAR_CELLS;
      const u = (column / EAR_CELLS) * 2 - 1;
      const half = width * reach * outlineAt(v);
      position.push(u * half, v * height * top, depth * Math.sqrt(1 - u * u) * (1 - v) ** 0.6);
      if (row === EAR_CELLS || column === EAR_CELLS) continue;
      const at = row * (EAR_CELLS + 1) + column;
      index.push(at, at + 1, at + EAR_CELLS + 1, at + 1, at + EAR_CELLS + 2, at + EAR_CELLS + 1);
    }
    return surfaceOf(position, index, toon(color, THREE.DoubleSide), shadows);
  };
  const lining = sheet(-hollow, inside, 0.74, 0.84, NO_SHADOW);
  lining.position.set(0, 0, 0.14);
  return group(sheet(-back, outside, 1, 1), sheet(-hollow, outside, 1, 1, NO_SHADOW), lining);
};

export const dot = (size: number, material: Solid) => ball([size, size, 0.25], material, undefined, NO_CAST);

type Rims = { surface: Surface; xs: readonly number[]; y: number; radius: number; color: Color; now: Pick<Now, 'mood' | 'blink'>; staysWhenShut?: boolean; height?: number };
export const rims = ({ surface, xs, y, radius, color, now: { mood, blink }, staysWhenShut = false, height = OVAL_EYES.height }: Rims): THREE.Group => group(...(mood.eyes && !staysWhenShut ? [] : xs).map((x) => {
  const rim = spot(surface, x, y - lidDrop(radius, blink), [radius + 0.7, radius * height * blink + 0.7, 0.45], toon(color), -0.05);
  return new EyePart(rim.quaternion.clone(), rim);
}));

export const whiskers = (color: Color, y: number, z: number): THREE.Group => group(...[-1, 1].flatMap((side) => [[0, 0.6], [-1.5, -0.8]].map(([up, drop]) =>
  tube([vec(side * 4, y + up, z), vec(side * 8, y + up + drop * 0.5, z + 0.5), vec(side * 12, y + up + drop, z - 0.6)], 0.17, flat(color), NO_SHADOW))));

type Chain = { base: THREE.Vector3; outwards: THREE.Vector3; joints: number; step: number; bend: (along: number) => readonly [heading: number, turn: number] };
export const chain = ({ base, outwards, joints, step, bend }: Chain): THREE.CatmullRomCurve3 => {
  const points = [base.clone()];
  for (let i = 1; i <= joints; i += 1) {
    const [heading, turn] = bend(i / joints);
    const along = outwards.clone().applyAxisAngle(vec(0, 1, 0), turn).normalize();
    points.push(points[i - 1].clone().addScaledVector(along, Math.cos(heading) * step).add(vec(0, Math.sin(heading) * step, 0)));
  }
  return new THREE.CatmullRomCurve3(points);
};

const RIBBON_STEPS = 40;
export const ribbon = (path: THREE.Curve<THREE.Vector3>, above: (along: number) => number, below: (along: number) => number, material: Solid) => {
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= RIBBON_STEPS; i += 1) {
    const at = path.getPointAt(i / RIBBON_STEPS);
    position.push(at.x, at.y + above(i / RIBBON_STEPS), at.z, at.x, at.y - below(i / RIBBON_STEPS), at.z);
    if (i < RIBBON_STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  return surfaceOf(position, index, material, { receive: false });
};

export const muzzleOf = (pale: Color, nose: Color, y: number, z: number, width: number, mood: Mood): THREE.Group => {
  const pads: Blob[] = [{ at: [-width * 0.7, y, z], r: [width, 2.5, 2.6] }, { at: [width * 0.7, y, z], r: [width, 2.5, 2.6] }, { at: [0, y - 1.7, z - 0.6], r: [2.8, 1.9, 2.3] }];
  const snout = blobs(...pads);
  return group(uncast(blobMeshes(toon(pale), ...pads)), spot(snout, 0, y + 1.5, [1.35, 0.95, 0.6], flat(nose), 0.3), wMouth(snout, y - 0.8, mood));
};

export const cone = (radius: number, height: number, sides: number, material: Solid) => mesh(new THREE.ConeGeometry(radius, height, sides), material);
