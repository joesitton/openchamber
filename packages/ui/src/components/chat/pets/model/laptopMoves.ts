import { FLOOR, type ModelKind } from './clips';
import { clamp, ease, lerp } from './motion';

export const PROP_SCALE = 1.22;
export const LAPTOP_Y = -15.7;
export const SEEN_FROM_ABOVE = 0.24;
export const HOLDING_TURN = 1.8;
export const REST_TURN = -0.22;
const REST_Z = -6;
export const MIDDLE = { y: 3.6, z: 4 };

type Point = { x: number; y: number };
type Place = Point & { z: number };
type Spin = { flip: number; turn: number; squash: number };

const seen = ({ x, y, z }: Place): Point => ({ x, y: y * Math.cos(SEEN_FROM_ABOVE) - z * Math.sin(SEEN_FROM_ABOVE) });
const middleOf = ({ x, y, z }: Place, turn: number): Place => ({
  x: x + MIDDLE.z * PROP_SCALE * Math.sin(turn), y: y + MIDDLE.y * PROP_SCALE, z: z + MIDDLE.z * PROP_SCALE * Math.cos(turn),
});

const REACHES = new Map<ModelKind, number>([
  ['dog', 3], ['alligator', 4], ['monstera', -1.2], ['snakePlant', -1], ['succulent', -1], ['bonsai', -1], ['ghost', 1], ['wisp', 0.4], ['droplet', 0.4], ['cloud', 0.6],
]);

export const THROWS = ['tossed', 'kicked', 'lobbed'] as const;
export type Throw = (typeof THROWS)[number];
export const LET_GO_S = 0.5;
const THROWN_FROM = { tossed: { distance: 28, y: -2 }, kicked: { distance: 25, y: LAPTOP_Y }, lobbed: { distance: 25, y: LAPTOP_Y } } satisfies Record<Throw, { distance: number; y: number }>;

export const thrownFrom = (kind: ModelKind, how: Throw): Point => {
  const { distance, y } = THROWN_FROM[how];
  const out = distance + (REACHES.get(kind) ?? 0);
  return seen(middleOf({ x: Math.sin(HOLDING_TURN) * out, y, z: Math.cos(HOLDING_TURN) * out }, HOLDING_TURN - Math.PI));
};
export const RESTS_AT = seen(middleOf({ x: 0, y: LAPTOP_Y, z: REST_Z }, REST_TURN));
export const REST_PLACE = { y: LAPTOP_Y, z: REST_Z };

const bounces = (share: number) => {
  const first = Math.min(1, share / 0.55);
  const second = clamp((share - 0.55) / 0.3);
  return { first, height: 28 * first * (1 - first) + 9 * second * (1 - second), squash: Math.sin(clamp((share - 0.53) / 0.1) * Math.PI) * 0.14 };
};

const FACING = HOLDING_TURN - Math.PI;
const FLYING_SHARE = 0.86;
export const spinAt = (how: Throw, share: number): Spin => {
  if (how === 'tossed') {
    const fall = Math.min(1, share / FLYING_SHARE);
    const after = clamp((share - FLYING_SHARE) / (1 - FLYING_SHARE));
    return { flip: lerp(-0.1, -Math.PI * 2, fall), turn: lerp(FACING, REST_TURN, ease(0, 0.8, fall)), squash: fall < 1 ? 0 : Math.sin(after * Math.PI) * 0.16 };
  }
  const turned = REST_TURN + Math.PI * 2;
  if (how === 'lobbed') return { flip: -Math.sin(share * Math.PI) * 0.5, turn: lerp(FACING, turned, share), squash: 0 };
  const along = 1 - (1 - share) ** 2;
  const { first, squash } = bounces(share);
  return { flip: Math.sin(first * Math.PI) * 0.3, turn: lerp(FACING, turned, lerp(ease(0, 1, share), along, 0.35)), squash };
};

const HEIGHTS = [17, 30, 38, 40, 42];
const SECONDS = [0.53, 0.7, 0.79, 0.81, 0.83];
const SKIP_S = 0.644;
export const flightSeconds = (how: Throw, place: number): number => {
  if (how === 'kicked') return SKIP_S;
  const flying = SECONDS[Math.min(place, SECONDS.length - 1)];
  return how === 'tossed' ? flying / FLYING_SHARE : flying;
};

export const flightAt = (how: Throw, place: number, from: Point, to: Point, share: number): Point => {
  if (how === 'kicked') {
    const along = 1 - (1 - share) ** 2;
    const { height, squash } = bounces(share);
    return { x: lerp(from.x, to.x, along), y: lerp(from.y, to.y, along) + (height - squash * 4) * Math.cos(SEEN_FROM_ABOVE) };
  }
  const fall = how === 'tossed' ? Math.min(1, share / FLYING_SHARE) : share;
  const height = HEIGHTS[Math.min(place, HEIGHTS.length - 1)];
  return { x: lerp(from.x, to.x, fall), y: lerp(from.y, to.y, fall) + 4 * height * fall * (1 - fall) - spinAt(how, share).squash * 8 };
};

const SHUT_S = 0.26;
const GOES_S = 0.15;
const SLIDE_S = 0.04;
const TIP_S = 0.14;
const SPEED = 55;
const SPIN = 8;
const GRAVITY = 484;
const DEPTH = 5;
const THICKNESS = 1.7;
export const TUMBLES_ABOUT = { y: 1, z: DEPTH };
export const CLEARS_S = 0.42;

export const tumbleAt = (seconds: number) => {
  const s = Math.max(0, seconds - GOES_S);
  const slid = s < SLIDE_S ? (SPEED * s * s) / (2 * SLIDE_S) : SPEED * (s - SLIDE_S / 2);
  const tipping = clamp(s - SLIDE_S, 0, TIP_S);
  const angle = (SPIN * tipping * tipping) / (2 * TIP_S);
  const up = PROP_SCALE * (THICKNESS * Math.cos(angle) - DEPTH * Math.sin(angle) - THICKNESS);
  const out = slid + PROP_SCALE * (THICKNESS * Math.sin(angle) + DEPTH * Math.cos(angle) - DEPTH);
  const free = Math.max(0, s - SLIDE_S - TIP_S);
  const sinking = PROP_SCALE * SPIN * (THICKNESS * Math.sin(angle) + DEPTH * Math.cos(angle));
  return {
    shut: Math.min(1, seconds / SHUT_S) ** 1.5,
    pitch: angle + SPIN * free,
    roll: 0.8 * free,
    moved: seen({ x: 8 * free, y: free === 0 ? up : up - sinking * free - (GRAVITY * free * free) / 2, z: out }),
  };
};
export const TUMBLES_FROM = seen({
  x: TUMBLES_ABOUT.z * PROP_SCALE * Math.sin(REST_TURN),
  y: LAPTOP_Y + TUMBLES_ABOUT.y * PROP_SCALE,
  z: REST_Z + TUMBLES_ABOUT.z * PROP_SCALE * Math.cos(REST_TURN),
});

export const LAPTOP_BOX = { left: -13, right: 12, top: 1, bottom: -20 };
const AROUND = { left: -18, right: 18, top: 18, bottom: -18 };
type LaptopMotion = { frames: number; seconds: number; frame: typeof LAPTOP_BOX };
const resting = (frames: number): LaptopMotion => ({ frames, seconds: frames, frame: LAPTOP_BOX });
const moving = (frames: number, seconds: number): LaptopMotion => ({ frames, seconds, frame: AROUND });
const TUMBLE = moving(60, 1.2);
export const LAPTOP_CLIPS = {
  terminal: resting(4), good: resting(1), bad: resting(1),
  tossed: moving(24, 1), kicked: moving(16, 1), lobbed: moving(16, 1),
  terminalFalls: TUMBLE, goodFalls: TUMBLE, badFalls: TUMBLE,
} satisfies Record<string, LaptopMotion>;
export type LaptopClip = keyof typeof LAPTOP_CLIPS;
export type LaptopFace = 'terminal' | 'good' | 'bad';

const FRONT_STEP = 30;
const TUCKED_STEP = 6;
export const TUCKED = 2;
export const placeInRow = (index: number, front: number): number => (
  index < front ? index * FRONT_STEP : (front - 1) * FRONT_STEP + Math.min(index - front + 1, TUCKED) * TUCKED_STEP
);
export const heightOnEdge = (y: number): number => y - FLOOR;
