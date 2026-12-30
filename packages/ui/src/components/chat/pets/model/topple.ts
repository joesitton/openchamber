import * as THREE from 'three';
import { FLOOR } from './clips';
import { settle } from './bending';
import type { Look } from './look';
import { eachPart, vec } from './parts';

const GRAVITY = 620;
const STEP = 1 / 240;
const START = 0.22;
const FACE_UP = 0.8;
const LYING = Math.PI / 2;
const HIP_GIVES = 0.75;
const { clamp, smoothstep } = THREE.MathUtils;

const floorAt = (z: number, radius: number) => FLOOR + radius + Math.max(0, z) * 0.24;

const placed = (tilt: number, roll: number, x: number, y: number) => new THREE.Matrix4().compose(
  vec(x, y, 0),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(-roll, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(vec(0, 0, 1), -tilt)),
  vec(1, 1, 1),
);

const SAMPLE_EVERY = 23;
const hullOf = (look: Look, body: THREE.Object3D): THREE.Vector3[] => {
  look.group.updateMatrixWorld(true);
  const toPet = look.group.matrixWorld.clone().invert();
  const points: THREE.Vector3[] = [];
  eachPart(body, (part) => {
    const matrix = toPet.clone().multiply(part.matrixWorld);
    const { position } = part.geometry.attributes;
    for (let i = 0; i < position.count; i += SAMPLE_EVERY) points.push(vec(0, 0, 0).fromBufferAttribute(position, i).applyMatrix4(matrix));
  });
  return points;
};
const lowest = (points: readonly THREE.Vector3[], { elements }: THREE.Matrix4) => {
  let low = Infinity;
  for (const p of points) low = Math.min(low, elements[1] * p.x + elements[5] * p.y + elements[9] * p.z);
  return low;
};

type Weight = { at: THREE.Vector3; before: THREE.Vector3; rest: THREE.Vector3; radius: number; length: number };
type Hung = Weight & { anchor: THREE.Vector3 };
const weight = (rest: THREE.Vector3, radius: number, length: number): Weight => ({ at: rest.clone(), before: rest.clone(), rest, radius, length });

const slideOnFloor = (point: Weight): void => {
  const floor = floorAt(point.at.z, point.radius);
  if (point.at.y >= floor) return;
  point.at.y = floor;
  point.before.x += (point.at.x - point.before.x) * 0.35;
  point.before.z += (point.at.z - point.before.z) * 0.35;
  point.before.y = point.at.y;
};
const drift = (point: Weight, stiff: number, matrix: THREE.Matrix4): void => {
  const moved = point.at.clone().sub(point.before).multiplyScalar(0.985);
  point.before.copy(point.at);
  point.at.add(moved);
  point.at.y -= GRAVITY * STEP * STEP;
  if (stiff > 0) point.at.lerp(point.rest.clone().applyMatrix4(matrix), stiff);
};
const ARM_SLACK = 0.92;
const pullArm = (arm: Hung, matrix: THREE.Matrix4): void => {
  const anchor = arm.anchor.clone().applyMatrix4(matrix);
  const reach = arm.at.clone().sub(anchor);
  const far = reach.length();
  const shortest = arm.length * ARM_SLACK;
  if (far > arm.length || far < shortest) arm.at.copy(anchor).add(reach.setLength(clamp(far, shortest, arm.length)));
};
const pullLeg = (leg: Hung, matrix: THREE.Matrix4, back: THREE.Matrix4): void => {
  const local = leg.at.clone().applyMatrix4(back).sub(leg.anchor).normalize();
  const straight = leg.rest.clone().sub(leg.anchor).normalize();
  const bent = straight.angleTo(local);
  if (bent > HIP_GIVES) local.copy(straight.clone().lerp(local, HIP_GIVES / bent).normalize());
  leg.at.copy(local.multiplyScalar(leg.length).add(leg.anchor).applyMatrix4(matrix));
};
const pullTail = (tail: readonly Weight[], matrix: THREE.Matrix4): void => {
  if (tail.length) tail[0].at.copy(tail[0].rest).applyMatrix4(matrix);
  for (let i = 1; i < tail.length; i += 1) {
    const [a, b] = [tail[i - 1], tail[i]];
    const gap = b.at.clone().sub(a.at);
    const off = gap.length() - b.length;
    gap.normalize();
    if (i === 1) {
      b.at.addScaledVector(gap, -off);
      continue;
    }
    a.at.addScaledVector(gap, off / 2);
    b.at.addScaledVector(gap, -off / 2);
    const before = tail[i - 2].at;
    const wide = b.at.distanceTo(before);
    const least = (a.length + b.length) * 0.93;
    if (wide < least) b.at.add(b.at.clone().sub(before).setLength((least - wide) * 0.5));
  }
};

export type Fallen = { tilt: number; limp: number; matrix: THREE.Matrix4; hands: THREE.Vector3[]; feet: THREE.Vector3[]; tail: THREE.Vector3[] };
type Standing = { look: Look; body: THREE.Object3D; hands: THREE.Vector3[]; hips: THREE.Vector3[]; feet: THREE.Vector3[]; tail: THREE.Vector3[]; seconds: number };

export const simulateFall = ({ look, body, hands, hips, feet, tail, seconds }: Standing): ((s: number) => Fallen) => {
  const hull = hullOf(look, body);
  const box = new THREE.Box3().setFromPoints(hull);
  const radii = vec(Math.min(16, (box.max.x - box.min.x) / 2), 13, Math.min(16, (box.max.z - box.min.z) / 2));
  const pivot = vec(feet[1].x + 2, FLOOR, feet[1].z);
  let [tilt, turning, roll, rolling, x, y, falling] = [0, 0, 0, 0, 0, 0, 0];
  let hasLanded = false;
  const arms = hands.map((hand, i): Hung => {
    const anchor = vec(look.shoulder.x * (i ? 1 : -1), look.shoulder.y, look.shoulder.z);
    return { ...weight(hand, 2.7, hand.distanceTo(anchor) * 1.12), anchor };
  });
  const legs = feet.map((foot, i): Hung => ({ ...weight(foot, 2.4, foot.distanceTo(hips[i])), anchor: hips[i] }));
  const tailPoints = tail.map((point, i) => weight(point, 2, i ? point.distanceTo(tail[i - 1]) : 0));
  const pushOut = (point: Weight, matrix: THREE.Matrix4, back: THREE.Matrix4, room: number) => {
    const local = point.at.clone().applyMatrix4(back);
    const depth = Math.hypot(local.x / (radii.x + room), local.y / (radii.y + room), local.z / (radii.z + room));
    if (depth < 1 && depth > 0.01) point.at.copy(local.multiplyScalar(1 / depth).applyMatrix4(matrix));
  };

  const frames: Fallen[] = [];
  for (let step = 0; step * STEP <= seconds; step += 1) {
    const time = step * STEP;
    const strength = 1 - smoothstep(time, START, START + 0.3);
    if (time < START) tilt = -0.07 * Math.sin((time / START) * Math.PI);
    else if (!hasLanded) {
      turning += 25 * Math.sin(Math.max(0, tilt) + 0.16) * STEP;
      tilt += turning * STEP;
    } else {
      turning += (-70 * (tilt - LYING) - 7.5 * turning) * STEP;
      tilt += turning * STEP;
      rolling += (-38 * (roll - FACE_UP) - 7 * rolling) * STEP;
      roll += rolling * STEP;
    }
    const turned = placed(tilt, roll, 0, 0);
    const rest = FLOOR - lowest(hull, turned);
    const onFoot = pivot.clone().applyMatrix4(turned);
    if (!hasLanded) {
      x = (pivot.x - onFoot.x) * (1 - 0.68 * smoothstep(tilt, 0.2, 1.3));
      y = FLOOR - onFoot.y;
      if (y < rest) {
        hasLanded = true;
        y = rest;
        falling = Math.min(46, turning * 9);
        turning *= 0.62;
        rolling = turning * 0.35;
      }
    } else {
      falling -= GRAVITY * STEP;
      y += falling * STEP;
      if (y <= rest) {
        y = rest;
        falling = falling < -26 ? falling * -0.25 : 0;
      }
      x += turning * STEP * 11;
    }
    const matrix = placed(tilt, roll, x, y);
    const back = matrix.clone().invert();
    for (const part of [...arms, ...legs]) drift(part, strength, matrix);
    tailPoints.forEach((point, i) => drift(point, i < 1 ? 1 : Math.max(strength, 0.02 * (1 - i / 4)), matrix));
    for (let pass = 0; pass < 8; pass += 1) {
      for (const arm of arms) {
        pullArm(arm, matrix);
        pushOut(arm, matrix, back, 1.2);
        slideOnFloor(arm);
      }
      for (const leg of legs) {
        pullLeg(leg, matrix, back);
        slideOnFloor(leg);
      }
      pullTail(tailPoints, matrix);
      for (const point of tailPoints.slice(2)) {
        pushOut(point, matrix, back, 1.4);
        slideOnFloor(point);
      }
    }
    frames.push({ tilt, limp: 1 - strength, matrix, hands: arms.map((arm) => arm.at.clone()), feet: legs.map((leg) => leg.at.clone()), tail: tailPoints.map((point) => point.at.clone()) });
  }
  return (s) => frames[Math.min(frames.length - 1, Math.round(s / STEP))];
};

const REBEND_STEPS = 60;
export const rebend = (root: THREE.Object3D, from: THREE.CatmullRomCurve3, to: THREE.CatmullRomCurve3): void => {
  const [before, after] = [from, to].map((path) => Array.from({ length: REBEND_STEPS + 1 }, (_, i) => ({ at: path.getPointAt(i / REBEND_STEPS), along: path.getTangentAt(i / REBEND_STEPS) })));
  const turns = before.map(({ along }, i) => new THREE.Quaternion().setFromUnitVectors(along, after[i].along));
  const step = from.getLength() / REBEND_STEPS;
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  eachPart(root, (part) => {
    part.geometry.applyMatrix4(toRoot.clone().multiply(part.matrixWorld));
    const { position } = part.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const point = vec(0, 0, 0).fromBufferAttribute(position, i);
      let nearest = 0;
      for (let k = 1; k <= REBEND_STEPS; k += 1) if (point.distanceToSquared(before[k].at) < point.distanceToSquared(before[nearest].at)) nearest = k;
      const over = clamp(point.clone().sub(before[nearest].at).dot(before[nearest].along) / step, -1, 1);
      const next = clamp(nearest + Math.sign(over), 0, REBEND_STEPS);
      const [mapped, onNext] = [nearest, next].map((k) => point.clone().sub(before[k].at).applyQuaternion(turns[k]).add(after[k].at));
      mapped.lerp(onNext, Math.abs(over));
      position.setXYZ(i, mapped.x, mapped.y, mapped.z);
    }
    part.geometry.computeVertexNormals();
  });
  settle(root);
};
