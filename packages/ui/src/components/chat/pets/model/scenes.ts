import type * as THREE from 'three';
import { canKick, CLIPS, secondsAt, TOSS_S, type ClipName, type LaptopFace, type ModelKind, type ModelLook } from './clips';
import { drawBellyUp, drawToppled } from './failedAnimals';
import { drawBurntOut, drawFallenSheet, drawSpilt } from './failedElementals';
import { drawSlumped, drawSporing, drawWithered } from './failedPlants';
import { seenFromAbove } from './figure';
import { drawDissipated } from './mist';
import { drawArrives, drawAsleep, drawCatch, drawDone, drawHeld, drawHelpers, drawQueued, drawStop, type DrawMoment } from './moments';
import { group } from './parts';
import { laptopProp, shutLaptop } from './props';
import { drawToss, type Toss } from './toss';
import { drawPose, drawTurn, LAPTOP_Y, type Pose, type Working } from './work';

type DrawFrame = (pet: ModelLook, index: number, s: number) => THREE.Group;

const LOOP_S = CLIPS.stand.seconds;

const posed = (pose: Pose): DrawFrame => (pet, _, s) => drawPose(pet, pose, s / LOOP_S);
const turned = (pose: Working): DrawFrame => (pet, index) => drawTurn(pet, pose, index);
const tossed = (toss: Omit<Toss, 'u'>): DrawFrame => (pet, _, s) => drawToss(pet, s / LOOP_S, { ...toss, u: s / TOSS_S });
const kicked = (next: Toss['next']): DrawFrame => (pet, index, s) => {
  if (!canKick(pet.kind)) throw new Error(`${pet.kind} has no feet to kick with`);
  return tossed({ next, kicks: true })(pet, index, s);
};
const played = (name: ClipName, draw: DrawMoment): DrawFrame => {
  const { seconds } = CLIPS[name];
  const cycles = Math.round(seconds / LOOP_S);
  return (pet, _, s) => draw(pet, s, ((s / seconds) * cycles) % 1);
};

const ENDINGS = {
  cat: drawToppled, bunny: drawToppled, chick: drawToppled, frog: drawToppled, penguin: drawToppled, alligator: drawToppled, dog: drawToppled,
  axolotl: drawBellyUp('axolotl'), hammerhead: drawBellyUp('hammerhead'),
  ...drawWithered, mushroom: drawSporing, cactus: drawSlumped,
  ghost: drawFallenSheet, wisp: drawBurntOut, droplet: drawSpilt, cloud: drawDissipated,
} satisfies Record<ModelKind, (pet: ModelLook, s: number) => THREE.Group>;

const SCENES = {
  stand: posed('stand'), read: posed('read'), find: posed('find'), edit: posed('edit'), term: posed('term'), needs: posed('needs'), aim: posed('aim'),
  turnRead: turned('read'), turnFind: turned('find'), turnEdit: turned('edit'), turnTerm: turned('term'),
  done: played('done', drawDone), asleep: played('asleep', drawAsleep), stop: played('stop', drawStop), queued: played('queued', drawQueued), arrives: played('arrives', drawArrives),
  failed: (pet, _, s) => ENDINGS[pet.kind](pet, s),
  held: played('held', drawHeld), catch: played('catch', drawCatch),
  helpers1: played('helpers1', drawHelpers([1])), helpers2: played('helpers2', drawHelpers([-1, 1])),
  tossRead: tossed({ next: 'read', kicks: false }), tossStand: tossed({ next: 'stand', kicks: false }), kickRead: kicked('read'), kickStand: kicked('stand'),
} satisfies Record<ClipName, DrawFrame>;

export const sceneAt = (pet: ModelLook, name: ClipName, index: number): THREE.Group => {
  const draw: DrawFrame = SCENES[name];
  return seenFromAbove(draw(pet, index, secondsAt(CLIPS[name], index)));
};

const LAPTOP_SCALE = 1.02;
const LAPTOP_TURN = -0.22;
export const laptopScene = (face: LaptopFace): THREE.Group => {
  const laptop = face === 'shut' ? shutLaptop() : laptopProp(0, face).group;
  laptop.scale.setScalar(LAPTOP_SCALE);
  laptop.position.y = LAPTOP_Y;
  laptop.rotation.y = LAPTOP_TURN;
  return seenFromAbove(group(laptop));
};
