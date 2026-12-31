import type * as THREE from 'three';
import { canKick, CLIPS, secondsAt, TOSS_S, type ClipName, type ModelKind, type ModelLook } from './clips';
import { drawBellyUp, drawToppled } from './failedAnimals';
import { drawBurntOut, drawFallenSheet, drawSpilt } from './failedElementals';
import { drawSlumped, drawSporing, drawWithered } from './failedPlants';
import { seenFromAbove } from './figure';
import { placeLaptop } from './flight';
import { LAPTOP_CLIPS, PROP_SCALE, REST_PLACE, REST_TURN, spinAt, THROWS, tumbleAt, TUMBLES_ABOUT, type LaptopClip, type Throw } from './laptopMoves';
import { drawDissipated } from './mist';
import { drawArrives, drawAsleep, drawCatch, drawDone, drawHeld, drawHelpers, drawQueued, drawStop, type DrawMoment } from './moments';
import { group, vec } from './parts';
import { laptopProp } from './props';
import { drawToss } from './toss';
import { drawBlink, drawPose, drawTurn, type Pose, type Working } from './work';

type DrawFrame = (pet: ModelLook, index: number, s: number) => THREE.Group;

const LOOP_S = CLIPS.stand.seconds;

const posed = (pose: Pose): DrawFrame => (pet, _, s) => drawPose(pet, pose, s / LOOP_S);
const turned = (pose: Working): DrawFrame => (pet, index) => drawTurn(pet, pose, index);
const thrown = (kicks: boolean): DrawFrame => (pet, _, s) => {
  if (kicks && !canKick(pet.kind)) throw new Error(`${pet.kind} has no feet to kick with`);
  return drawToss(pet, s / LOOP_S, { kicks, u: s / TOSS_S });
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
  stand: posed('stand'), blink: drawBlink, read: posed('read'), find: posed('find'), edit: posed('edit'), term: posed('term'), needs: posed('needs'), aim: posed('aim'),
  turnRead: turned('read'), turnFind: turned('find'), turnEdit: turned('edit'), turnTerm: turned('term'),
  done: played('done', drawDone), asleep: played('asleep', drawAsleep), stop: played('stop', drawStop), queued: played('queued', drawQueued), arrives: played('arrives', drawArrives),
  failed: (pet, _, s) => ENDINGS[pet.kind](pet, s),
  held: played('held', drawHeld), catch: played('catch', drawCatch),
  helpers1: played('helpers1', drawHelpers([1])), helpers2: played('helpers2', drawHelpers([-1, 1])),
  toss: thrown(false), kick: thrown(true),
} satisfies Record<ClipName, DrawFrame>;

export const sceneAt = (pet: ModelLook, name: ClipName, index: number): THREE.Group => {
  const draw: DrawFrame = SCENES[name];
  return seenFromAbove(draw(pet, index, secondsAt(CLIPS[name], index)));
};

const FALLING = { terminalFalls: 'terminal', goodFalls: 'good', badFalls: 'bad' } as const;
const ABOUT = vec(0, TUMBLES_ABOUT.y, TUMBLES_ABOUT.z);
const isThrow = (clip: LaptopClip): clip is Throw => THROWS.some((how) => how === clip);
const isFall = (clip: LaptopClip): clip is keyof typeof FALLING => clip in FALLING;

const drawLaptop = (clip: LaptopClip, index: number): THREE.Group => {
  const { frames, seconds } = LAPTOP_CLIPS[clip];
  if (isThrow(clip)) {
    const { group: laptop } = laptopProp(0, 'terminal');
    const { flip, turn, squash } = spinAt(clip, index / (frames - 1));
    placeLaptop(laptop, vec(0, 0, 0), turn, flip, squash);
    return laptop;
  }
  if (isFall(clip)) {
    const { group: laptop, shutBy } = laptopProp(0, FALLING[clip]);
    const { shut, pitch, roll } = tumbleAt((index / (frames - 1)) * seconds);
    shutBy(shut);
    laptop.rotation.set(pitch, REST_TURN, roll, 'YXZ');
    laptop.position.copy(ABOUT).multiplyScalar(-PROP_SCALE).applyEuler(laptop.rotation);
    laptop.scale.setScalar(PROP_SCALE);
    return laptop;
  }
  const { group: laptop } = laptopProp(0, clip, index);
  laptop.rotation.y = REST_TURN;
  laptop.position.set(0, REST_PLACE.y, REST_PLACE.z);
  laptop.scale.setScalar(PROP_SCALE);
  return laptop;
};
export const laptopScene = (clip: LaptopClip, index: number): THREE.Group => seenFromAbove(group(drawLaptop(clip, index)));
