import * as THREE from 'three';
import type { Frame } from './clips';
import { Hat } from './hat';
import { eachPart, type Part } from './parts';

export const drawnParts = (root: THREE.Object3D): Part[] => {
  const parts: Part[] = [];
  root.traverseVisible((node) => {
    eachPart(node, (part) => {
      if (part === node && !(part.material instanceof THREE.ShaderMaterial)) parts.push(part);
    });
  });
  return parts;
};

export const colorsOf = (root: THREE.Object3D): string[] => drawnParts(root).flatMap(({ material }) => ('color' in material ? [material.color.getHexString()] : []));

export const eachVertex = (root: THREE.Object3D, visit: (point: THREE.Vector3) => void): void => {
  root.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  for (const part of drawnParts(root)) {
    const { position } = part.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) visit(point.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld));
  }
};

const eachEdge = (parts: Part[], into: THREE.Matrix4, visit: (from: THREE.Vector3, to: THREE.Vector3) => void): void => {
  for (const part of parts) {
    const { attributes: { position }, index } = part.geometry;
    const move = into.clone().multiply(part.matrixWorld);
    const points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(move));
    const corner = (i: number) => points[index ? index.getX(i) : i];
    for (let i = 0; i < (index?.count ?? position.count); i += 3) for (let k = 0; k < 3; k += 1) visit(corner(i + k), corner(i + ((k + 1) % 3)));
  }
};

export const areaOf = (parts: Part[]): number => {
  let area = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { geometry: { attributes: { position }, index } } of parts) for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    [a, b, c].forEach((point, k) => point.fromBufferAttribute(position, index ? index.getX(i + k) : i + k));
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return area;
};

const wide = ({ x, z }: THREE.Vector3): number => Math.hypot(x, z);
const heightOn = (profile: ReadonlyArray<readonly [number, number]>, r: number): number => {
  const i = Math.max(1, profile.findIndex(([far]) => far >= r));
  const [[r0, y0], [r1, y1]] = [profile[i - 1], profile[i]];
  return y0 + ((y1 - y0) * (r - r0)) / (r1 - r0);
};

export const hatsIn = (root: THREE.Object3D): Hat[] => {
  const hats: Hat[] = [];
  root.traverseVisible((node) => { if (node instanceof Hat) hats.push(node); });
  return hats;
};

const SKIN = 0.25;
/** Triangle edges that come out through the hat's crown or brim, for a hat that keeps its form (no pet with a bending head). */
export const hatPokes = (root: THREE.Object3D): number => {
  root.updateMatrixWorld(true);
  const [hat] = hatsIn(root);
  if (!hat) throw new Error('The scene has no hat');
  const own = new Set(drawnParts(hat));
  const { brim, crown, tall, isOpen } = hat.fit;
  const crownTop: ReadonlyArray<readonly [number, number]> = [[0, tall - 0.8], [crown * 0.35, tall], [crown * 0.72, tall - 0.5], [crown * 0.86, tall * 0.6], [crown, 0.8]];
  const brimTop: ReadonlyArray<readonly [number, number]> = [[crown, 0.8], [brim * 0.8, 0.4], [brim, 1.1]];
  const isOver = (point: THREE.Vector3): boolean => {
    const r = wide(point);
    if (r > crown + SKIN) return point.y > heightOn(brimTop, Math.min(r, brim)) + SKIN;
    return !isOpen && point.y > heightOn(crownTop, Math.max(0, r - SKIN)) + SKIN;
  };
  let pokes = 0;
  eachEdge(drawnParts(root).filter((part) => !own.has(part)), hat.matrixWorld.clone().invert(), (from, to) => {
    if (wide(from) > brim || wide(to) > brim || isOver(from) === isOver(to)) return;
    if (!isOpen || Math.min(from.y, to.y) < tall - 1) pokes += 1;
  });
  return pokes;
};

const POT_WALL = [[-13.4, 0], [-12.2, 8.6], [-7.4, 11.8], [-2.4, 12.4], [2.6, 12.4]] as const;
/** Edges of succulent leaves that go through the wall of the pot, which is the scene's first part. */
export const potPokes = (root: THREE.Object3D): number => {
  root.updateMatrixWorld(true);
  const parts = drawnParts(root);
  const isInside = (point: THREE.Vector3): boolean => POT_WALL.some(([y1, r1], i) => {
    if (i === 0 || point.y > y1 || point.y < POT_WALL[i - 1][0]) return false;
    const [y0, r0] = POT_WALL[i - 1];
    return wide(point) < r0 + ((r1 - r0) * (point.y - y0)) / (y1 - y0) - SKIN;
  });
  let pokes = 0;
  eachEdge(parts.filter((part) => part.material.vertexColors), parts[0].matrixWorld.clone().invert(), (from, to) => {
    if (isInside(from) !== isInside(to) && Math.max(wide(from), wide(to)) > 10.8) pokes += 1;
  });
  return pokes;
};

export const reachOf = (root: THREE.Object3D): Frame => {
  const reach = { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity };
  eachVertex(root, ({ x, y }) => {
    reach.left = Math.min(reach.left, x);
    reach.right = Math.max(reach.right, x);
    reach.top = Math.max(reach.top, y);
    reach.bottom = Math.min(reach.bottom, y);
  });
  return reach;
};
