import * as THREE from 'three';
import { outline } from './outline';
import { ball, ClosedOutline, group, mesh, NO_CAST, NO_SHADOW, Part, tapered, tube, vec, type Solid, type Triple } from './parts';

type Hit = { at: THREE.Vector3; normal: THREE.Vector3 };
export type Surface = (x: number, y: number, lift?: number) => Hit;
export type Blob = { at?: Triple; r: Triple };
type Flat = readonly [x: number, y: number];

const SHEET_MIDDLE = { x: 20, y: 24.5 };
const fromSheet = (point: THREE.Vector2): Flat => [point.x - SHEET_MIDDLE.x, SHEET_MIDDLE.y - point.y];

export const slab = (d: string, depth: number, material: Solid, [ax, ay]: Flat, bevel: number): Part => {
  const outlines = outline(d).map((points) => new ClosedOutline(points.map((point) => new THREE.Vector2(point.x - ax, ay - point.y))));
  const geometry = new THREE.ExtrudeGeometry(outlines, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4 });
  geometry.translate(0, 0, -depth / 2);
  return mesh(geometry, material);
};

const RIM = 0.98;
export const blobs = (...parts: Blob[]): Surface => (x, y, lift = 0) => {
  let best: (Hit & { fit: number }) | undefined;
  for (const { at = [0, 0, 0], r } of parts) {
    const dx = (x - at[0]) / r[0];
    const dy = (y - at[1]) / r[1];
    const over = dx * dx + dy * dy;
    const fit = over > RIM ? Math.sqrt(RIM / over) : 1;
    const dz = Math.sqrt(1 - over * fit * fit);
    const z = at[2] + dz * r[2];
    if (best && (fit < 1 || (best.fit === 1 && best.at.z >= z))) continue;
    best = { fit, at: vec(at[0] + dx * fit * r[0], at[1] + dy * fit * r[1], z), normal: vec((dx * fit) / r[0], (dy * fit) / r[1], dz / r[2]).normalize() };
  }
  if (!best) throw new Error('A surface needs at least one blob');
  return { at: best.at.clone().addScaledVector(best.normal, lift), normal: best.normal };
};
export const blobMeshes = (material: Solid, ...parts: Blob[]): THREE.Group => group(...parts.map(({ at = [0, 0, 0], r }) => ball(r, material, vec(...at))));

type Turned = { made: Part; surface: Surface; radius: (y: number) => number };
export const turned = (points: readonly Flat[], material: Solid, { deep = 1, sharp = false } = {}): Turned => {
  const raw = points.map(([r, y]) => new THREE.Vector2(r, y));
  const profile = sharp ? raw : new THREE.SplineCurve(raw).getPoints(70).map((point) => new THREE.Vector2(Math.max(0, point.x), point.y));
  const fromBottomUp = [...profile].reverse();
  const made = mesh(new THREE.LatheGeometry(fromBottomUp, 64), material);
  made.scale.z = deep;
  const radius = (y: number) => {
    for (let i = 1; i < profile.length; i += 1) {
      const [a, b] = [profile[i - 1], profile[i]];
      if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y));
    }
    return 0.01;
  };
  const surface: Surface = (x, y, lift = 0) => {
    const r = Math.max(radius(y), 0.5);
    const cx = Math.max(-r * 0.99, Math.min(r * 0.99, x));
    const z = Math.sqrt(r * r - cx * cx);
    const normal = vec(cx / r, -(radius(y + 0.3) - radius(y - 0.3)) / 0.6, z / r / deep).normalize();
    return { at: vec(cx, y, z * deep).addScaledVector(normal, lift), normal };
  };
  return { made, surface, radius };
};

const DECAL_RINGS = 12;
export const decal = (surface: Surface, d: string, material: Solid, lift = 0.12): THREE.Group => group(...outline(d).map((points) => {
  const rim = points.map(fromSheet);
  const count = rim.length;
  const area = rim.reduce((sum, [x, y], i) => sum + x * rim[(i + 1) % count][1] - rim[(i + 1) % count][0] * y, 0);
  if (area < 0) rim.reverse();
  const cx = rim.reduce((sum, [x]) => sum + x, 0) / count;
  const cy = rim.reduce((sum, [, y]) => sum + y, 0) / count;
  const position: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  for (let k = 0; k <= DECAL_RINGS; k += 1) for (const [x, y] of rim) {
    const { at, normal } = surface(cx + ((x - cx) * k) / DECAL_RINGS, cy + ((y - cy) * k) / DECAL_RINGS, lift);
    position.push(at.x, at.y, at.z);
    normals.push(normal.x, normal.y, normal.z);
  }
  for (let k = 0; k < DECAL_RINGS; k += 1) for (let i = 0; i < count; i += 1) {
    const next = (i + 1) % count;
    const [a, b, c, e] = [k * count + i, k * count + next, (k + 1) * count + i, (k + 1) * count + next];
    index.push(a, c, b, b, c, e);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return mesh(geometry, material, NO_CAST);
}));

export const oval = (x: number, y: number, rx: number, ry: number): string => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

export const spot = (surface: Surface, x: number, y: number, size: Triple, material: Solid, lift = 0.1): Part => {
  const { at, normal } = surface(x, y, lift);
  const made = ball(size, material, at, NO_SHADOW);
  made.quaternion.setFromUnitVectors(vec(0, 0, 1), normal);
  return made;
};

export const line = (surface: Surface, points: readonly Flat[], radius: number, material: Solid, lift = 0.1): THREE.Group =>
  tube(points.map(([x, y]) => surface(x, y, lift).at), radius, material, NO_CAST);

const onBall = ([rx, ry, rz]: Triple, across: number, up: number): THREE.Vector3 =>
  vec(Math.sin(across) * Math.cos(up) * rx, Math.sin(up) * ry, Math.cos(across) * Math.cos(up) * rz);

const SUNK = 0.55;
export const streak = ([rx, ry, rz]: Triple, path: ReadonlyArray<readonly [across: number, up: number]>, width: number, material: Solid): Part => {
  const guide = new THREE.CatmullRomCurve3(path.map(([across, up]) => vec(across, up, 0)));
  const along = new THREE.CatmullRomCurve3(guide.getPoints(14).map((point) => onBall([rx - SUNK, ry - SUNK, rz - SUNK], point.x, point.y)));
  const made = tapered(along, (t) => (width + 0.15) * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.6, material);
  made.castShadow = false;
  return made;
};

export const fleck = <Mark extends THREE.Object3D>([rx, ry, rz]: Triple, across: number, up: number, part: Mark, lift = 0): Mark => {
  const at = onBall([rx, ry, rz], across, up);
  const normal = vec(at.x / rx ** 2, at.y / ry ** 2, at.z / rz ** 2).normalize();
  part.position.copy(at).addScaledVector(normal, lift);
  part.quaternion.setFromUnitVectors(vec(0, 0, 1), normal);
  return part;
};
