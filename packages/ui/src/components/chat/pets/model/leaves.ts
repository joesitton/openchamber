import * as THREE from 'three';
import { cheeks, eyes, wMouth, type Now } from './face';
import { painted } from './grid';
import { clamp } from './motion';
import { ball, group, mesh, toon, vec, type Color, type Solid } from './parts';
import { turned, type Surface } from './surfaces';

export const GOLDEN_ANGLE = 2.39996;

type Along = (v: number) => number;
type Leaf = {
  length: number;
  width: Along;
  arch?: Along;
  twist?: Along;
  slant?: Along;
  cup?: number;
  plump?: number;
  columns?: number;
  rows?: number;
  paint: (u: number, v: number) => Color;
  skip?: (u: number, v: number) => boolean;
};
const PATH_STEPS = 60;
const straight: Along = () => 0;

export const leaf = ({ length, width, arch = straight, twist = straight, slant = straight, cup = 0, plump = 0, columns = 16, rows = 28, paint, skip }: Leaf): THREE.Group => {
  const headingAt = (v: number) => vec(0, Math.cos(arch(v)), Math.sin(arch(v)));
  const path = [vec(0, 0, 0)];
  for (let i = 0; i < PATH_STEPS; i += 1) path.push(path[i].clone().add(headingAt(i / PATH_STEPS).multiplyScalar(length / PATH_STEPS)));
  const middle = (v: number) => {
    if (v <= 0) return headingAt(0).multiplyScalar(v * length);
    const i = Math.min(PATH_STEPS - 1, Math.floor(v * PATH_STEPS));
    return path[i].clone().lerp(path[i + 1], Math.min(1, v * PATH_STEPS - i));
  };
  const face = (side: number) => (u: number, along: number) => {
    const v = Math.min(1, along + slant(along) * Math.abs(u));
    const a = arch(clamp(v));
    const up = vec(0, Math.sin(a), -Math.cos(a));
    const across = vec(Math.cos(twist(v)), 0, 0).addScaledVector(up, Math.sin(twist(v)));
    const above = up.multiplyScalar(Math.cos(twist(v))).add(vec(-Math.sin(twist(v)), 0, 0));
    const half = width(along);
    const swell = side * plump * Math.sqrt(Math.max(0, 1 - u * u)) * Math.sin(Math.PI * clamp(along * 0.92 + 0.06)) ** 0.6;
    return middle(v).addScaledVector(across, u * half).addScaledVector(above, cup * u * u * half + swell);
  };
  const made = group(painted({ columns, rows, at: face(plump ? 0.45 : 0), paint, skip }));
  if (plump) made.add(painted({ columns, rows, at: face(-1), paint, skip }));
  return made;
};

export const planted = (part: THREE.Object3D, at: THREE.Vector3, around: number, out = 0): THREE.Group => {
  const inner = group(part);
  inner.rotation.x = out;
  const made = group(inner);
  made.rotation.y = around;
  made.position.copy(at);
  return made;
};

type Pot = { profile: ReadonlyArray<readonly [number, number]>; coat: Color; rimColor: Color; rim: readonly [radius: number, y: number, height: number]; deep?: number };
export const pot = ({ profile, coat, rimColor, rim: [r, y, h], deep = 1 }: Pot) => {
  const vessel = turned(profile, toon(coat), { deep });
  const rim = turned([[0, y + h / 2 - 1.2], [r - 1.6, y + h / 2 - 1], [r - 1.2, y + h / 2], [r, y + h / 2 - 0.4], [r, y - h / 2 + 0.4], [r - 0.6, y - h / 2], [0, y - h / 2]], toon(rimColor), { sharp: true, deep });
  const soil = mesh(new THREE.CylinderGeometry(r - 1.6, r - 1.6, 0.6, 40), toon('#5b4030'));
  soil.position.y = y + h / 2 - 0.7;
  soil.scale.z = deep;
  return { made: group(vessel.made, rim.made, soil), surface: vessel.surface };
};

type PotFace = { eyesAt: readonly [x: number, y: number, radius: number]; cheeksAt: readonly [x: number, y: number]; mouthAt: number };
export const potFace = (front: Surface, now: Now, { eyesAt: [ex, ey, radius], cheeksAt: [cx, cy], mouthAt }: PotFace): THREE.Group =>
  group(eyes(front, [-ex, ex], ey, now, radius), cheeks(front, cx, cy), wMouth(front, mouthAt, now.mood));

const TUFTS = 17;
export const foliage = ([x, y, z, r]: readonly [number, number, number, number], dark: Solid, light: Solid, seed: number): THREE.Group => {
  const made = group(ball([r * 0.9, r * 0.36, r * 0.78], dark, vec(x, y - 0.4, z)));
  for (let i = 0; i < TUFTS; i += 1) {
    const out = Math.sqrt((i + 0.3) / TUFTS);
    const around = i * GOLDEN_ANGLE + seed;
    const size = r * (0.36 - out * 0.1) * (0.88 + ((i * 7 + seed * 3) % 5) / 18);
    const lift = r * 0.42 * (1 - out * out);
    made.add(ball([size, size * 0.82, size], i < 7 || i % 4 === 0 ? light : dark, vec(x + Math.sin(around) * out * r * 0.92, y + lift, z + Math.cos(around) * out * r * 0.8)));
  }
  return made;
};
