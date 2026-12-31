import * as THREE from 'three';
import { armTo } from './arms';
import { bake, nod, type Bend } from './bending';
import { FLOOR, type ModelKind, type ModelLook } from './clips';
import { EyePart, nowAt, type Mood } from './face';
import { Hat, hatFor } from './hat';
import { KINDS } from './kinds';
import { SEEN_FROM_ABOVE } from './laptopMoves';
import { eachLeg, upperOf, type Leg, type Look } from './look';
import { wave } from './motion';
import { eachPart, group, vec, type Part } from './parts';

type Life = { pitch: number; roll: number; breath: number };
export const STILL: Life = { pitch: 0, roll: 0, breath: 1 };
export const alive = (t: number, work: number): Life => {
  const lead = wave(t, 1, 0.12);
  return { pitch: lead * 0.026 * work, roll: lead * 0.034 * (1 - 0.6 * work), breath: 1 + wave(t, 1, 0.45) * 0.014 };
};

const HIP = vec(0, -12, 0);
const lifeMatrix = ({ pitch, roll, breath }: Life, angle = 0): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(HIP.x, HIP.y, HIP.z)
  .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(angle + pitch, 0, roll)))
  .multiply(new THREE.Matrix4().makeScale(2 - breath, breath, 2 - breath))
  .multiply(new THREE.Matrix4().makeTranslation(-HIP.x, -HIP.y, -HIP.z));

const TIPS_BY = 0.55;
type Posture = { down: number; aside: number; life: Life };
export const bendOver = (look: Look, { down, aside, life }: Posture): void => {
  if (!look.head) {
    const lean = lifeMatrix(life, down * TIPS_BY);
    lean.decompose(look.tips.position, look.tips.quaternion, look.tips.scale);
    look.shoulder = look.shoulder.clone().applyMatrix4(lean);
    return;
  }
  const { head, mould, rear, root } = look;
  const bend = nod(down, aside);
  const move = lifeMatrix(life);
  bake(head, (point) => bend(mould(point), point).applyMatrix4(move));
  look.shoulder = mould(look.shoulder).applyMatrix4(move);
  rear.position.add(mould(root).applyMatrix4(move)).sub(root);
};

const FACING_AWAY = 0.2;
export const hideEyesFacingAway = (look: Look, down: number, aside: number): void => {
  const nodded = new THREE.Euler(down, aside, 0, 'YXZ');
  look.group.traverse((node) => {
    if (node instanceof EyePart) node.visible = vec(0, 0, 1).applyQuaternion(node.facing).applyEuler(nodded).transformDirection(look.group.matrixWorld).z > (look.eyeEdge ?? FACING_AWAY);
  });
};

export const petAt = ({ kind, coat, hasHat }: ModelLook, t: number, { mood, moveHat, isHatOff = false }: Pick<FigureOptions, 'mood' | 'moveHat' | 'isHatOff'> = {}): Look => {
  const look = KINDS[kind](coat, nowAt(t, mood, hasHat));
  if (hasHat && !isHatOff) {
    const hat = hatFor(kind);
    moveHat?.(hat);
    upperOf(look).add(hat);
  }
  return look;
};
export const bareheaded = (pet: ModelLook): ModelLook => ({ ...pet, hasHat: false });

const GREY = new THREE.Color('#85868c');
const fade = (look: Look, dye: THREE.Color, share: number): void => {
  const materials = new Set([look.arm]);
  if (look.hand.kind === 'paw' && look.hand.bands instanceof THREE.MeshToonMaterial) materials.add(look.hand.bands);
  const color = new THREE.Color();
  const worn = new Set<Part>();
  look.group.traverse((node) => { if (node instanceof Hat) eachPart(node, (part) => worn.add(part)); });
  eachPart(look.group, (part) => {
    const { geometry, material } = part;
    if (worn.has(part) || !(material instanceof THREE.MeshToonMaterial)) return;
    if (!material.vertexColors) {
      materials.add(material);
      return;
    }
    const painted = geometry.attributes.color;
    for (let i = 0; i < painted.count; i += 1) {
      color.fromBufferAttribute(painted, i).lerp(dye, share);
      painted.setXYZ(i, color.r, color.g, color.b);
    }
  });
  for (const material of materials) material.color.lerp(dye, share);
};

type FigureOptions = {
  mood?: Mood;
  down?: number;
  aside?: number;
  life?: Life;
  legs?: (leg: Leg, look: Look) => void;
  dull?: number;
  dye?: THREE.Color;
  warp?: Bend;
  moveHat?: (hat: THREE.Object3D) => void;
  isHatOff?: boolean;
};
export const figure = (pet: ModelLook, t: number, { mood, down = 0, aside = 0, life = alive(t, 0), legs, dull = 0, dye = GREY, warp, moveHat, isHatOff }: FigureOptions = {}): Look => {
  const look = petAt(pet, t, { mood, moveHat, isHatOff });
  if (legs) eachLeg(look.group, (leg) => legs(leg, look));
  if (warp && look.tips) {
    bake(look.tips, warp);
    look.shoulder = warp(look.shoulder.clone());
  }
  bendOver(look, { down: look.head ? down * (look.bend ?? 1) : down, aside, life });
  look.tips?.rotateY(aside);
  if (dull) fade(look, dye, dull);
  return look;
};

const sizes = new Map<ModelKind, THREE.Box3>();
export const sizeOf = (kind: ModelKind): THREE.Box3 => {
  const known = sizes.get(kind);
  if (known) return known;
  const look = figure({ kind, coat: 0, hasHat: false }, 0.1, { life: STILL });
  look.group.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(upperOf(look), true);
  sizes.set(kind, size);
  return size;
};
export const seatOf = (kind: ModelKind): number => FLOOR - sizeOf(kind).min.y;

type HandPlace = (side: number) => THREE.Vector3;
type Reach = { bend?: HandPlace; isOpen?: boolean; isWorld?: boolean };
export const reachOut = (root: THREE.Group, look: Look, at: HandPlace, { bend = (side) => vec(side * 1.6, 1.6, 0), isOpen = false, isWorld = false }: Reach = {}): void => {
  look.group.updateMatrixWorld(true);
  for (const side of [-1, 1]) {
    const from = vec(look.shoulder.x * side, look.shoulder.y, look.shoulder.z).applyMatrix4(look.group.matrixWorld);
    const to = isWorld ? at(side) : at(side).applyMatrix4(look.group.matrixWorld);
    root.add(armTo({ look, from, to, bend: bend(side), thumbSide: side > 0 ? -1 : 1, isOpen }));
  }
};
export const beside = (look: Look): HandPlace => (side) => vec(side * (look.shoulder.x + 4.4), look.shoulder.y - 5, 5);
const RAISE = vec(7.4, 13.5, 4);
export const raised = (look: Look, by = 0): HandPlace => (side) => {
  const to = look.raise ?? RAISE;
  return vec(side * (look.shoulder.x + to.x + by), look.shoulder.y + to.y, to.z);
};
export const between = (from: HandPlace, to: HandPlace, share: number): HandPlace => (side) => from(side).lerp(to(side), share);

export const squash = (look: Look, wide: number, tall: number, up = 0): void => {
  look.group.scale.set(wide, tall, wide);
  look.group.position.y += FLOOR * (1 - tall) + up;
};

export const seenFromAbove = (root: THREE.Object3D): THREE.Group => {
  const made = group(root);
  made.rotation.x = SEEN_FROM_ABOVE;
  return made;
};
