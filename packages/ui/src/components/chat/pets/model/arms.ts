import * as THREE from 'three';
import { cone } from './animalParts';
import type { Hand, Look } from './look';
import { ball, band, flat, group, mesh, NO_CAST, tapered, toon, tube, vec, type Part } from './parts';

type HandOf<Kind extends Hand['kind']> = Extract<Hand, { kind: Kind }>;

const pawHand = (look: Look, { color, pad }: HandOf<'paw'>, isOpen: boolean): THREE.Group => {
  const fur = color ?? look.arm;
  const made = group(ball([3.1, 2.75, 2.5], fur, vec(0.5, 0, 0)));
  if (!isOpen) {
    for (const y of [0.95, -0.95]) made.add(tube([vec(2.3, y, 1.75), vec(3.35, y * 0.9, 0.7)], 0.2, flat(look.line), NO_CAST));
    return made;
  }
  for (const [x, y] of [[2.3, 1.75], [3, 0], [2.3, -1.75]]) made.add(ball([1.25, 1.2, 1.5], fur, vec(x, y, 0.2)));
  const skin = flat(pad);
  made.add(ball([1.25, 1.45, 0.4], skin, vec(0.2, 0, 2.25), NO_CAST));
  for (const [x, y] of [[2.5, 1.75], [3.2, 0], [2.5, -1.75]]) made.add(ball([0.62, 0.66, 0.35], skin, vec(x, y, 1.55), NO_CAST));
  return made;
};

const splayedHand = (look: Look, { length, radius, tip, claw }: HandOf<'splayed'>): THREE.Group => {
  const made = group(ball([2.5, 2.3, 2], look.arm, vec(0.2, 0, 0)));
  for (const turn of [-0.95, -0.32, 0.32, 0.95]) {
    const reach = 1.4 + length;
    const end = vec(0.3 + Math.cos(turn) * reach, Math.sin(turn) * reach, 0.3);
    made.add(tube([vec(0.3, 0, 0), end], radius, look.arm), ball([tip, tip, tip * 0.85], look.arm, end));
    if (!claw) continue;
    const nail = cone(0.62, 1.7, 12, toon(claw));
    nail.position.set(end.x + Math.cos(turn) * 1.2, end.y + Math.sin(turn) * 1.2, 0.3);
    nail.rotation.z = turn - Math.PI / 2;
    made.add(nail);
  }
  return made;
};

const thumbedHand = (look: Look): THREE.Group => {
  const thumb = mesh(new THREE.CapsuleGeometry(0.95, 1.7, 6, 14), look.arm);
  thumb.position.set(0.6, 2.5, 0.5);
  thumb.rotation.z = -0.5;
  const made = group(ball([3, 2.55, 2.3], look.arm, vec(0.6, 0, 0)), thumb);
  for (const y of [0.85, -0.1, -1.05]) made.add(tube([vec(2.4, y, 1.75), vec(3.3, y, 0.75)], 0.16, flat(look.line), NO_CAST));
  return made;
};

export const BACK_OUT = vec(0, 0, 1);
export const BACK_UP = vec(0, 1, 0);

type Arm = { look: Look; from: THREE.Vector3; to: THREE.Vector3; bend: THREE.Vector3; thumbSide?: number; isOpen?: boolean; backOfHand?: THREE.Vector3 };
export const armTo = ({ look, from, to, bend, thumbSide = 1, isOpen = false, backOfHand = BACK_OUT }: Arm): THREE.Group | Part => {
  if (look.hand.kind === 'loose') return ball([2.9, 2.7, 2.7], look.arm, to);
  const path = new THREE.QuadraticBezierCurve3(from, from.clone().lerp(to, 0.5).add(bend), to);
  if (look.hand.kind === 'fin') return tapered(path, (along) => 2.9 * Math.sin(Math.PI * (0.12 + 0.88 * along)) ** 0.55 + 0.05, look.arm, 0.5);
  const forward = path.getTangentAt(1);
  const hand = look.hand.kind === 'paw' ? pawHand(look, look.hand, isOpen) : look.hand.kind === 'splayed' ? splayedHand(look, look.hand) : thumbedHand(look);
  const z = backOfHand.clone().addScaledVector(forward, -forward.dot(backOfHand)).normalize();
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward, z.clone().cross(forward).normalize(), z));
  if (thumbSide < 0) hand.scale.y = -1;
  hand.position.copy(to);
  const bands = look.hand.kind === 'paw' ? look.hand.bands : undefined;
  const rings = bands ? [0.4, 0.62].map((at) => band(path, at, at + 0.1, () => 2, bands)) : [];
  return group(mesh(new THREE.TubeGeometry(path, 32, 2, 18), look.arm), ball([2, 2, 2], look.arm, from), hand, ...rings);
};
