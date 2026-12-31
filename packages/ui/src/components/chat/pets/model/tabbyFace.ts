import * as THREE from 'three';
import { rims } from './animalParts';
import { ROUND_EYES, type Now } from './face';
import { flat, NO_SHADOW, tapered, tube, uncast, vec, type Solid } from './parts';
import type { Surface } from './surfaces';

type Path = Array<[number, number]>;

const BROW_WHISKERS = [{ x: 5.6, out: 2.6, up: 7.6 }, { x: 6.9, out: 3.2, up: 3.7 }];
const CHEEK_WHISKERS = [[-1.7, -0.9, 0.9], [-2.6, -2.4, 0.8], [-3.5, -3.9, 0.7]];

export const tabbyStripes = (side: number): Path[] => [
  [[side * 0.68, 0.13], [side * 0.92, 0.14], [side * 1.2, 0.02], [side * 1.48, -0.18]],
  [[side * 0.76, -0.1], [side * 0.96, -0.16], [side * 1.16, -0.32]],
  ...[1.7, 2, 2.3, 2.6, 2.9].map((across): Path => [[side * across, 0.95], [side * (across - 0.08), 0.45], [side * (across - 0.02), -0.12]]),
];

const foreheadMarks = (front: Surface, stripe: Solid): THREE.Object3D[] => {
  const roundEnds = (s: number) => Math.min(1, Math.sin(Math.PI * s) * 1.7 + 0.03) ** 0.6;
  const mark = (points: ReadonlyArray<readonly [number, number]>, widthAt: (along: number) => number) => {
    const path = new THREE.CatmullRomCurve3(points.map(([x, y]) => front(x, y, -0.35).at));
    return uncast(tapered(path, (s) => widthAt(s) * roundEnds(s), stripe));
  };
  return [
    ...[-1, 1].map((side) => mark([[side * 4.2, 7.2], [side * 4.25, 8.4], [side * 4.2, 9.7], [side * 4.1, 11.2]], (s) => 1 - 0.65 * s)),
    mark([[0, 10.4], [0, 11.2], [0, 12], [0, 12.9]], () => 0.5),
    mark([[-2.3, 12.8], [-2.1, 11.4], [-1.7, 10.1], [-0.9, 9], [0, 8.7], [0.9, 9], [1.7, 10.1], [2.1, 11.4], [2.3, 12.8]], (s) => 0.5 + 0.2 * Math.sin(Math.PI * s) ** 2),
  ];
};

const browWhiskers = (front: Surface, color: Solid): THREE.Object3D[] => [-1, 1].flatMap((side) => BROW_WHISKERS.map(({ x, out, up }) => {
  const root = front(side * x, 6.7, -0.2).at;
  const bend = vec(root.x + side * out * 0.42, root.y + up * 0.56, root.z + 1);
  return tube([root, bend, vec(root.x + side * out, root.y + up, root.z + 0.6)], 0.12, color, NO_SHADOW);
}));
const cheekWhiskers = (color: Solid): THREE.Object3D[] => [-1, 1].flatMap((side) => CHEEK_WHISKERS.map(([y, drop, arch]) => (
  tube([vec(side * 4.2, y, 12.9), vec(side * 8.6, y + drop * 0.5 + arch, 13.4), vec(side * 13, y + drop, 12.4)], 0.17, color, NO_SHADOW)
)));

type Face = { front: Surface; stripe: Solid; pale: string; whiskers: string; now: Now };
export const tabbyFace = ({ front, stripe, pale, whiskers, now }: Face): THREE.Object3D[] => {
  const hair = flat(whiskers);
  return [
    rims({ surface: front, xs: [-5.5, 5.5], y: 2.4, radius: 2.75, height: ROUND_EYES.height, color: pale, now }),
    ...foreheadMarks(front, stripe),
    ...browWhiskers(front, hair),
    ...cheekWhiskers(hair),
  ];
};
