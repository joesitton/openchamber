import type * as THREE from 'three';
import { ball, flat, toon, uncast, vec } from './parts';
import { decal, oval, spot, type Surface } from './surfaces';

const BLAZE = 'M19.2 22.1C20.3 22.1 20.7 23.6 20.4 25L19.6 27.6 15.6 27.8C15 26.8 15.8 25.8 16.7 25 17.6 24.1 18 22.2 19.2 22.1z';
const BIB = 'M10.6 30.4C13 31.2 15 30.2 17 30.6 19 30.2 22 30.2 24 30.6 26 30.2 27.6 31.2 29.4 30.4 29 34.4 25.6 37 20 37.4 14.4 37 11 34.4 10.6 30.4z';
const BIB_EDGE = 'M9.2 29.9C10.6 30.4 13 31.8 15 31.8 L25 31.8C27 31.8 29.4 30.4 30.8 29.9 30.2 34.6 26.4 37.2 20 37.4 13.6 37.2 9.8 34.6 9.4 29.9z';
const NOSE_EDGE = 'M17.95 25C18.7 24.35 21.3 24.35 22.05 25 22.2 26.1 20.9 27.45 20 27.45 19.1 27.45 17.8 26.1 17.95 25z';
const FRECKLES = [[3.1, -1.7], [4.2, -2.1], [3.7, -3]];

export const halfWhiteCoat = (front: Surface, white: string, tan: string): THREE.Object3D[] => [
  decal(front, BLAZE, toon(white), 0.1),
  decal(front, BIB_EDGE, toon(tan), 0.07),
  decal(front, BIB, toon(white), 0.14),
];

export const halfTanMuzzle = (snout: Surface, tan: string, stripes: string): THREE.Object3D[] => [
  uncast(ball([3.14, 2.54, 2.64], toon(tan), vec(2.2, -2.9, 11.3))),
  ...FRECKLES.map(([x, y]) => spot(snout, x, y, [0.3, 0.26, 0.15], toon(stripes), 0.08)),
  decal(snout, oval(18.6, 27.6, 1.75, 1.05), toon(tan), 0.1),
  decal(snout, NOSE_EDGE, flat(stripes), 0.36),
];
