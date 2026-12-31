import * as THREE from 'three';
import { smooth } from './motion';
import { eachPart, vec } from './parts';

export type Bend = (point: THREE.Vector3) => THREE.Vector3;

type Figure = {
  widerCrown?: number;
  widerSeat?: number;
  boxy?: number;
  tall?: number;
  neck?: number;
  neckAt?: number;
  chest?: number;
  back?: number;
  haunch?: number;
  rearHeight?: number;
  rearWidth?: number;
  rearDrop?: number;
};

export const moulded = ({ widerCrown = 0, widerSeat = 0, boxy = 0, tall = 1, neck = 0, neckAt = -5, chest = 0, back = 0, haunch = 0, rearHeight = 1, rearWidth = 1, rearDrop = 0 }: Figure): Bend => (p) => {
  const h = Math.min(1.1, Math.max(-1.1, p.y / 13));
  const pinch = neck * Math.exp(-(((p.y - neckAt) / 3.2) ** 2));
  const width = 1 + (h > 0 ? widerCrown : widerSeat) * h * h + boxy * h * h - pinch;
  const low = smooth((2 - p.y) / 12);
  let x = p.x * width;
  let y = p.y;
  let z = p.z * (1 + (width - 1) * 0.7);
  if (p.z > 0) z += chest * low * smooth(p.z / 9);
  else {
    const q = Math.min(1, -p.z / 12.8);
    z *= 1 + back + haunch * low;
    x *= 1 + (rearWidth - 1) * q * q;
    y = y * (1 + (rearHeight - 1) * q * q) - rearDrop * q * q;
  }
  return vec(x, (y + 13) * tall - 13, z);
};

export const withStump = (mould: Bend, root: THREE.Vector3, along: THREE.Vector3, radius: number, out: number): Bend => {
  const base = mould(root);
  const axis = along.clone().normalize();
  const spread = 2 * (radius * 1.05) ** 2;
  return (p) => {
    const at = mould(p);
    const from = at.clone().sub(base);
    const ahead = from.dot(axis);
    if (ahead <= 0) return at;
    const aside = from.lengthSq() - ahead * ahead;
    return at.addScaledVector(axis, out * Math.exp(-aside / spread) * smooth(ahead / 2));
  };
};

export const startOf = (path: THREE.Curve<THREE.Vector3>): THREE.Vector3 => path.getPointAt(0.14).sub(path.getPointAt(0));

export const nod = (down: number, aside: number) => {
  const turn = new THREE.Euler();
  return (bent: THREE.Vector3, before: THREE.Vector3): THREE.Vector3 => {
    const share = smooth((before.z * 0.6 + before.y * 0.5 + 9) / 16);
    return bent.applyEuler(turn.set(down * share, aside * share, 0, 'YXZ'));
  };
};

export const settle = (root: THREE.Object3D): void => root.traverse((node) => {
  if (node === root) return;
  node.position.set(0, 0, 0);
  node.quaternion.identity();
  node.scale.set(1, 1, 1);
});

const STEP = 0.02;
export const bake = (root: THREE.Object3D, bend: Bend): void => {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const at = vec(0, 0, 0);
  const n = vec(0, 0, 0);
  eachPart(root, (part) => {
    part.geometry.applyMatrix4(toRoot.clone().multiply(part.matrixWorld));
    const { position, normal } = part.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      at.fromBufferAttribute(position, i);
      const to = bend(at);
      n.fromBufferAttribute(normal, i);
      const u = (Math.abs(n.y) < 0.9 ? vec(0, 1, 0) : vec(1, 0, 0)).cross(n).normalize();
      const w = n.clone().cross(u);
      const du = bend(at.clone().addScaledVector(u, STEP)).sub(to);
      const dw = bend(at.clone().addScaledVector(w, STEP)).sub(to);
      n.copy(du.cross(dw).normalize());
      normal.setXYZ(i, n.x, n.y, n.z);
      position.setXYZ(i, to.x, to.y, to.z);
    }
  });
  settle(root);
};
