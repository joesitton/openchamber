import * as THREE from 'three';
import type { Frame } from './clips';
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

export const eachVertex = (root: THREE.Object3D, visit: (point: THREE.Vector3) => void): void => {
  root.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  for (const part of drawnParts(root)) {
    const { position } = part.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) visit(point.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld));
  }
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
