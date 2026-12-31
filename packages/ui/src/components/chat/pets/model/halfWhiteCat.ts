import * as THREE from 'three';
import { rims } from './animalParts';
import { ROUND_EYES, type Now } from './face';
import { ball, flat, NO_SHADOW, tapered, toon, tube, uncast, vec, type Solid } from './parts';
import { decal, oval, spot, type Surface } from './surfaces';

export type HalfWhite = { tan: string; pale: string; iris: string; ears: string; whiskers: string };

const BLAZE = 'M19.2 22.1C20.3 22.1 20.7 23.6 20.4 25L19.6 27.6 15.6 27.8C15 26.8 15.8 25.8 16.7 25 17.6 24.1 18 22.2 19.2 22.1z';
const BIB = 'M10.6 30.4C13 31.2 15 30.2 17 30.6 19 30.2 22 30.2 24 30.6 26 30.2 27.6 31.2 29.4 30.4 29 34.4 25.6 37 20 37.4 14.4 37 11 34.4 10.6 30.4z';
const BIB_EDGE = 'M9.2 29.9C10.6 30.4 13 31.8 15 31.8 L25 31.8C27 31.8 29.4 30.4 30.8 29.9 30.2 34.6 26.4 37.2 20 37.4 13.6 37.2 9.8 34.6 9.4 29.9z';
const NOSE_EDGE = 'M17.95 25C18.7 24.35 21.3 24.35 22.05 25 22.2 26.1 20.9 27.45 20 27.45 19.1 27.45 17.8 26.1 17.95 25z';
const FRECKLES = [[3.1, -1.7], [4.2, -2.1], [3.7, -3]];
const BROW_WHISKERS = [{ x: 5.6, out: 2.6, up: 7.6 }, { x: 6.9, out: 3.2, up: 3.7 }];

export const HALF_WHITE_STRIPES = {
  face: (side: number): Array<Array<[number, number]>> => [
    [[side * 0.68, 0.13], [side * 0.92, 0.14], [side * 1.2, 0.02], [side * 1.48, -0.18]],
    [[side * 0.76, -0.1], [side * 0.96, -0.16], [side * 1.16, -0.32]],
  ],
  flanks: [1.7, 2, 2.3, 2.6, 2.9],
};
export const DROOPING_WHISKERS = [[-1.7, -0.9, 0.9], [-2.6, -2.4, 0.8], [-3.5, -3.9, 0.7]];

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

const browWhiskers = (front: Surface, color: string): THREE.Object3D[] => [-1, 1].flatMap((side) => BROW_WHISKERS.map(({ x, out, up }) => {
  const root = front(side * x, 6.7, -0.2).at;
  const bend = vec(root.x + side * out * 0.42, root.y + up * 0.56, root.z + 1);
  return tube([root, bend, vec(root.x + side * out, root.y + up, root.z + 0.6)], 0.12, flat(color), NO_SHADOW);
}));

type Face = { front: Surface; stripe: Solid; white: string; now: Now };
export const halfWhiteFace = (colors: HalfWhite, { front, stripe, white, now }: Face): THREE.Object3D[] => [
  rims({ surface: front, xs: [-5.5, 5.5], y: 2.4, radius: 2.75, height: ROUND_EYES.height, color: colors.pale, now }),
  decal(front, BLAZE, toon(white), 0.1),
  decal(front, BIB_EDGE, toon(colors.tan), 0.07),
  decal(front, BIB, toon(white), 0.14),
  ...foreheadMarks(front, stripe),
  ...browWhiskers(front, colors.whiskers),
];

export const halfTanMuzzle = (colors: HalfWhite, snout: Surface, stripes: string): THREE.Object3D[] => [
  uncast(ball([3.14, 2.54, 2.64], toon(colors.tan), vec(2.2, -2.9, 11.3))),
  ...FRECKLES.map(([x, y]) => spot(snout, x, y, [0.3, 0.26, 0.15], toon(stripes), 0.08)),
  decal(snout, oval(18.6, 27.6, 1.75, 1.05), toon(colors.tan), 0.1),
  decal(snout, NOSE_EDGE, flat(stripes), 0.36),
];
