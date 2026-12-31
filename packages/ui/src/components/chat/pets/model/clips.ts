export const MODEL_KINDS = [
  'cat', 'bunny', 'chick', 'frog', 'penguin', 'axolotl', 'hammerhead', 'alligator', 'dog',
  'sprout', 'mushroom', 'cactus', 'monstera', 'snakePlant', 'succulent', 'bonsai',
  'ghost', 'wisp', 'droplet', 'cloud',
] as const;
export type ModelKind = (typeof MODEL_KINDS)[number];
export type ModelLook = { kind: ModelKind; coat: number; hasHat: boolean };

export type Frame = { left: number; right: number; top: number; bottom: number };
export type Clip = { seconds: number; frames: number; loops: boolean; frame: Frame };
export type ClipName =
  | 'stand' | 'read' | 'find' | 'edit' | 'term' | 'needs'
  | 'turnRead' | 'turnFind' | 'turnEdit' | 'turnTerm'
  | 'done' | 'asleep' | 'stop' | 'failed' | 'queued' | 'arrives'
  | 'held' | 'helpers1' | 'helpers2' | 'aim' | 'catch'
  | 'tossRead' | 'tossStand' | 'kickRead' | 'kickStand';

export const FLOOR = -17.4;

const FRAMES_PER_SECOND = 20;
export const TURN_FRAMES = 8;
const TURN_FRAME_S = 0.042;
const loop = (seconds: number, frame: Frame): Clip => ({ seconds, frames: Math.round(seconds * FRAMES_PER_SECOND), loops: true, frame });
const once = (seconds: number, frame: Frame): Clip => ({ seconds, frames: Math.round(seconds * FRAMES_PER_SECOND) + 1, loops: false, frame });

const LOOP_S = 2.4;
export const TOSS_S = 1.4;

const WORKING: Frame = { left: -34, right: 33, top: 31, bottom: -23 };
const TURNING: Frame = { left: -38, right: 33, top: 31, bottom: -23 };
const ONE_ARM_UP: Frame = { left: -29, right: 28, top: 31, bottom: -21 };
const THROWING: Frame = { left: -38, right: 60, top: 33, bottom: -25 };
const TURN: Clip = { seconds: TURN_FRAMES * TURN_FRAME_S, frames: TURN_FRAMES, loops: false, frame: TURNING };

export const CLIPS = {
  stand: loop(LOOP_S, { left: -29, right: 25, top: 31, bottom: -21 }),
  read: loop(LOOP_S, WORKING),
  find: loop(LOOP_S, WORKING),
  edit: loop(LOOP_S, WORKING),
  term: loop(LOOP_S, WORKING),
  needs: loop(LOOP_S, ONE_ARM_UP),
  turnRead: TURN,
  turnFind: TURN,
  turnEdit: TURN,
  turnTerm: TURN,
  done: once(3, { left: -33, right: 33, top: 45, bottom: -22 }),
  asleep: loop(4.4, { left: -29, right: 25, top: 27, bottom: -25 }),
  stop: loop(4, { left: -29, right: 40, top: 31, bottom: -22 }),
  failed: once(3, { left: -29, right: 42, top: 42, bottom: -28 }),
  queued: loop(6, { left: -29, right: 25, top: 27, bottom: -29 }),
  arrives: once(2.4, { left: -33, right: 33, top: 99, bottom: -22 }),
  held: loop(2.7, { left: -30, right: 25, top: 33, bottom: -25 }),
  helpers1: loop(3.8, { left: -29, right: 42, top: 31, bottom: -23 }),
  helpers2: loop(3.8, { left: -43, right: 42, top: 31, bottom: -23 }),
  aim: loop(LOOP_S, ONE_ARM_UP),
  catch: loop(LOOP_S, { left: -31, right: 31, top: 31, bottom: -22 }),
  tossRead: once(TOSS_S, THROWING),
  tossStand: once(TOSS_S, THROWING),
  kickRead: once(TOSS_S, THROWING),
  kickStand: once(TOSS_S, THROWING),
} satisfies Readonly<Record<ClipName, Clip>>;

export const secondsAt = ({ seconds, frames, loops }: Clip, index: number): number => (index / (loops ? frames : frames - 1)) * seconds;

export const LAPTOP_FRAME: Frame = { left: -11, right: 10, top: -2, bottom: -20 };
export type LaptopFace = 'code' | 'terminal' | 'shut';

const FOOTLESS: ReadonlySet<ModelKind> = new Set(['hammerhead', 'ghost', 'wisp', 'cloud']);
export const canKick = (kind: ModelKind): boolean => !FOOTLESS.has(kind);

const HEAD_TOPS = {
  cat: 19, bunny: 28.6, chick: 17.2, frog: 12.5, penguin: 20.5, axolotl: 13.8, hammerhead: 19.3, alligator: 9.7, dog: 13.6,
  sprout: 25.8, mushroom: 24.7, cactus: 17.6, monstera: 26.8, snakePlant: 24.5, succulent: 15.7, bonsai: 24.8,
  ghost: 20.2, wisp: 26.1, droplet: 22.8, cloud: 15.7,
} satisfies Record<ModelKind, number>;
const HATTED_TOPS = {
  cat: 20, bunny: 28.6, chick: 19.3, frog: 16.5, penguin: 25.9, axolotl: 16.2, hammerhead: 19.3, alligator: 15.5, dog: 19.9,
  sprout: 27.6, mushroom: 29.3, cactus: 22, monstera: 24.6, snakePlant: 22.7, succulent: 22.3, bonsai: 29.4,
  ghost: 26.5, wisp: 26.1, droplet: 24.3, cloud: 20.9,
} satisfies Record<ModelKind, number>;
export const headTop = (kind: ModelKind, hasHat = false): number => (hasHat ? HATTED_TOPS : HEAD_TOPS)[kind];

const EYE_LEVELS = {
  cat: 0.3, bunny: 1.3, chick: 2.1, frog: 6.5, penguin: 4, axolotl: -1.1, hammerhead: 3.8, alligator: 5.5, dog: 1.5,
  sprout: -1.6, mushroom: -3.6, cactus: -0.6, monstera: -5.6, snakePlant: -5.2, succulent: -6.6, bonsai: -7.4,
  ghost: 3.3, wisp: -2.2, droplet: -3.3, cloud: -0.9,
} satisfies Record<ModelKind, number>;
export const eyeLevel = (kind: ModelKind): number => EYE_LEVELS[kind];
