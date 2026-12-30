import type * as THREE from 'three';
import { armTo, BACK_OUT, BACK_UP } from './arms';
import type { ModelLook } from './clips';
import { alive, bendOver, beside, hideEyesFacingAway, petAt } from './figure';
import { flyLaptop, kickAt, kickLaptop, throwAt, type Kick } from './flight';
import { eachLeg, NEAR_LEG, type Look } from './look';
import { ease, lerp } from './motion';
import { group, vec } from './parts';
import { bookProp, laptopProp } from './props';
import { aheadOf, bookPlace, GAZE, GLANCE, hover, PROP_SCALE, shoulderAt, TURN } from './work';

const KICKED = 0.3;
const RELEASED = 0.36;

const stepIntoKick = (look: Look, kick: Kick, turn: number, glance: number): void => {
  const { group: pet } = look;
  pet.updateMatrixWorld(true);
  const standing = pet.matrixWorld.clone();
  pet.position.add(vec(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(kick.step));
  pet.position.y += kick.lift;
  pet.rotation.set(kick.lean, turn - glance + kick.twist, kick.tip, 'YXZ');
  pet.updateMatrixWorld(true);
  const planted = pet.matrixWorld.clone().invert().multiply(standing);
  eachLeg(pet, (leg) => {
    if (leg.side !== NEAR_LEG) {
      leg.updateMatrix();
      planted.clone().multiply(leg.matrix).decompose(leg.position, leg.quaternion, leg.scale);
      return;
    }
    leg.rotation.x = kick.swing;
    if (leg.sole) {
      leg.scale.y = kick.reach;
      leg.sole.scale.y /= kick.reach;
      leg.position.z += -kick.swing * (kick.swing > 0 ? 3 : 4);
    } else {
      leg.scale.y = kick.stretch;
      leg.position.z += Math.max(0, -kick.swing) * 2.2;
    }
  });
};

const balancedHand = (look: Look, side: number, arms: number): THREE.Vector3 => (side < 0
  ? vec(-look.shoulder.x - 5.5, look.shoulder.y + 0.5 - arms * 0.5, look.tips ? 4 + arms * 6 : 2 + arms * 11)
  : vec(look.shoulder.x + 1, look.shoulder.y - 1 + Math.max(0, -arms) * 2.5, 11 - arms * 5)
).applyMatrix4(look.group.matrixWorld);

export type Toss = { next: 'read' | 'stand'; kicks: boolean; u: number };

export const drawToss = (pet: ModelLook, t: number, { next, kicks, u }: Toss): THREE.Group => {
  const look = petAt(pet, t);
  const { group: character } = look;
  const kick = kicks ? kickAt(u) : null;
  const { crouch, fling, grip, letGo, next: on, propOut } = kick ?? throwAt(u);
  const work = next === 'read' ? 1 : 1 - on;
  const turn = TURN * work;
  const glance = (look.glance ?? GLANCE) * work;
  const ahead = aheadOf(look, TURN);
  character.rotation.set(crouch * -0.1 + fling * 0.13, turn - glance, 0, 'YXZ');
  character.scale.set(1 + crouch * 0.05 - fling * 0.03, 1 - crouch * 0.09 + fling * 0.06, 1 + crouch * 0.05 - fling * 0.03);
  character.position.y = hover(look, t) - crouch * 1.4 + fling;
  if (kick) stepIntoKick(look, kick, turn, glance);
  const watching = kick ? GAZE.edit * (1 - 0.6 * ease(0.34, 0.5, u)) : lerp(GAZE.edit, -0.16, ease(0.2, 0.38, u));
  const gaze = lerp(watching, next === 'read' ? GAZE.read : 0, ease(0.56, 0.84, u));
  const down = look.head ? gaze * (look.bend ?? 1) : 0;
  bendOver(look, { down: look.head ? down : gaze, aside: 0, life: alive(t, work) });
  character.updateMatrixWorld(true);
  hideEyesFacingAway(look, down, 0);

  const laptop = laptopProp();
  (kick ? kickLaptop : flyLaptop)(laptop.group, { u, ahead, facing: TURN - Math.PI });
  const root = group(character, laptop.group);
  const gripped = (side: number) => (side < 0 ? laptop.right : laptop.left).clone()
    .lerp(vec(side < 0 ? 7.6 : -7.6, 0.6, 5.5), grip).applyMatrix4(laptop.group.matrixWorld);

  let then = (side: number) => beside(look)(side).applyMatrix4(character.matrixWorld);
  if (next === 'read') {
    const book = bookProp();
    const { distance, y } = bookPlace(look);
    book.group.position.copy(ahead(15, -13).lerp(ahead(distance, y), propOut));
    book.group.rotation.set(-0.7 - (1 - propOut) * 0.7, TURN - Math.PI, 0, 'YXZ');
    book.group.scale.setScalar(PROP_SCALE * Math.max(0.001, propOut));
    book.group.updateMatrixWorld(true);
    book.group.visible = propOut > 0.02;
    root.add(book.group);
    then = (side) => (side < 0 ? book.right : book.left).clone().applyMatrix4(book.group.matrixWorld);
  }

  const handAt = (side: number) => {
    if (kick) {
      const balanced = balancedHand(look, side, kick.arms);
      return u < KICKED ? gripped(side).lerp(balanced, letGo) : balanced.lerp(then(side), on);
    }
    return u < RELEASED ? gripped(side) : ahead(21, 3).add(vec(0, 0, side < 0 ? 5 : -5)).lerp(then(side), letGo);
  };
  for (const side of [-1, 1]) {
    const working = side < 0 ? vec(0, -2, 1.5) : vec(0, -1.5, -1);
    const resting = vec(side * 1.6, 1.6, 0).applyAxisAngle(vec(0, 1, 0), turn);
    root.add(armTo({
      look, from: shoulderAt(look, side, work), to: handAt(side), bend: working.lerp(resting, 1 - work),
      thumbSide: side > 0 && (on < 0.5 || work < 0.5) ? -1 : 1, backOfHand: BACK_UP.clone().lerp(BACK_OUT, letGo),
    }));
  }
  return root;
};
