import type * as THREE from 'three';
import { armTo, BACK_UP } from './arms';
import { TURN_FRAMES, type ModelLook } from './clips';
import { BLINK, type Mood } from './face';
import { alive, bendOver, beside, hideEyesFacingAway, petAt } from './figure';
import { HOLDING_TURN as TURN, LAPTOP_Y, PROP_SCALE } from './laptopMoves';
import type { Look } from './look';
import { wave } from './motion';
import { group, vec } from './parts';
import { bookProp, fileProp, glassTool, laptopProp } from './props';

export const GLANCE = 0.6;
export const GAZE = { read: 0.32, find: 0.26, edit: 0.36, term: 0.36 };

export type Working = keyof typeof GAZE;
export type Pose = Working | 'stand' | 'needs' | 'aim';

export const hover = (look: Look, t: number): number => (look.floats ? 0.8 + wave(t) * 0.8 : 0);
export const aheadOf = (look: Look, angle: number) => (distance: number, y: number): THREE.Vector3 => {
  const reach = look.reach ?? 0;
  return vec(Math.sin(angle) * (distance + reach), y, Math.cos(angle) * (distance + reach));
};
export const shoulderAt = (look: Look, side: number, work: number): THREE.Vector3 => vec(
  look.shoulder.x * side * (1 - 0.14 * work),
  look.shoulder.y - (look.head ? 2.6 * work : 0),
  look.shoulder.z + (look.head ? 2.5 : 4.5) * work,
).applyMatrix4(look.group.matrixWorld);
const bookPlace = (look: Look) => ({ distance: look.head ? 20.5 : 19, y: look.head ? -6.4 : -7.6 });

const isWorking = (pose: Pose): pose is Working => pose in GAZE;

export const drawPose = (pet: ModelLook, pose: Pose, t: number, { yaw, mood }: { yaw?: number; mood?: Mood } = {}): THREE.Group => {
  const look = petAt(pet, t, { mood });
  const gaze = isWorking(pose) ? GAZE[pose] : 0;
  const work = isWorking(pose) ? 1 : 0;
  const turn = yaw ?? TURN * work;
  const ahead = aheadOf(look, turn);
  look.group.rotation.set(0, turn - (look.glance ?? GLANCE) * work, 0, 'YXZ');
  look.group.position.y = hover(look, t);
  const down = look.head ? gaze * (look.bend ?? 1) : 0;
  const aside = look.head && pose === 'find' ? wave(t) * -0.07 : 0;
  bendOver(look, { down: look.head ? down : gaze, aside, life: alive(t, work) });
  look.group.updateMatrixWorld(true);
  hideEyesFacingAway(look, down, aside);
  const root = group(look.group);

  const place = (prop: THREE.Group, at: THREE.Vector3, tilt: number, roll = 0) => {
    prop.position.copy(at);
    prop.rotation.set(tilt, turn - Math.PI, roll, 'YXZ');
    prop.scale.setScalar(PROP_SCALE);
    prop.updateMatrixWorld(true);
    root.add(prop);
    return (point: THREE.Vector3) => point.clone().applyMatrix4(prop.matrixWorld);
  };
  const shoulder = (side: number) => shoulderAt(look, side, work);
  const holdBetween = (near: THREE.Vector3, far: THREE.Vector3) => root.add(
    armTo({ look, from: shoulder(-1), to: near, bend: vec(0, -2, 1.5) }),
    armTo({ look, from: shoulder(1), to: far, bend: vec(0, -1.5, -1) }),
  );

  if (pose === 'read') {
    const book = bookProp();
    const { distance, y } = bookPlace(look);
    const at = place(book.group, ahead(distance, y), -0.7);
    holdBetween(at(book.right), at(book.left));
  } else if (pose === 'find') {
    const file = fileProp();
    const at = place(file.group, ahead(look.head ? 22 : 21, look.head ? -5 : -6), -0.42);
    const glass = glassTool();
    glass.position.copy(at(vec(-1 + wave(t) * 2.2, 1.4 + wave(t, 2) * 1.5, 3.6)));
    glass.rotation.set(-0.42, turn - Math.PI, 0.55, 'YXZ');
    glass.updateMatrixWorld(true);
    root.add(glass);
    holdBetween(vec(0, -8.4, 0.4).applyMatrix4(glass.matrixWorld), at(file.left));
  } else if (pose === 'edit' || pose === 'term') {
    const beat = wave(t, 6);
    const laptop = laptopProp(beat, pose === 'term' ? 'terminal' : 'code');
    const at = place(laptop.group, ahead(21, LAPTOP_Y + wave(t, 6, 0.12) ** 2 * 0.4), beat ** 2 * 0.012, beat * 0.018);
    const tap = (side: number, lift: number) => {
      const key = side < 0 ? laptop.right : laptop.left;
      const apart = look.hand.kind === 'loose' ? vec(side * -1.6, 0, side * -2) : vec(0, 0, 0);
      return at(key.clone().add(apart)).add(vec(0, Math.max(0, lift) * 1.9 - (look.hand.kind === 'fin' ? 1.6 : 0), 0));
    };
    root.add(
      armTo({ look, from: shoulder(-1), to: tap(-1, -beat), bend: vec(0, -0.5, 1.5), thumbSide: 1, backOfHand: BACK_UP }),
      armTo({ look, from: shoulder(1), to: tap(1, beat), bend: vec(0, 0, -0.5), thumbSide: -1, backOfHand: BACK_UP }),
    );
  } else if (pose === 'needs' || pose === 'aim') {
    const waving = pose === 'needs' ? wave(t, 2) * 1.6 : 0;
    root.add(
      armTo({ look, from: shoulder(1), to: vec(look.shoulder.x + 8 + waving, look.shoulder.y + 13, 5), bend: vec(4, -4, 2), isOpen: true }),
      armTo({ look, from: shoulder(-1), to: vec(-look.shoulder.x - 4.4, look.shoulder.y - 5, 5), bend: vec(-1.6, 1.6, 0) }),
    );
  } else {
    for (const side of [1, -1]) root.add(armTo({ look, from: shoulder(side), to: beside(look)(side).applyMatrix4(look.group.matrixWorld), bend: vec(side * 1.6, 1.6, 0).applyAxisAngle(vec(0, 1, 0), turn), thumbSide: -side }));
  }
  return root;
};

export const drawTurn = (pet: ModelLook, pose: Working, index: number): THREE.Group => {
  const along = (index + 1) / (TURN_FRAMES + 1);
  return drawPose(pet, pose, 0, { yaw: GLANCE + (TURN - GLANCE) * along * along * (3 - 2 * along) });
};

export const drawBlink = (pet: ModelLook, index: number): THREE.Group => drawPose(pet, 'stand', 0, { mood: BLINK[index] });
