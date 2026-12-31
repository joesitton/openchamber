import * as THREE from 'three';
import { chain, cuppedEar, dot, muzzleOf, rims, ROUND, whiskers } from './animalParts';
import { moulded, startOf, withStump } from './bending';
import { cheeks, eyes, ROUND_EYES, wMouth } from './face';
import { DROOPING_WHISKERS, HALF_WHITE_STRIPES, halfTanMuzzle, halfWhiteFace, type HalfWhite } from './halfWhiteCat';
import { hinged, inCoats, limbs, pawFeet } from './look';
import { flick, TAU } from './motion';
import { ball, band, block, curve, flat, group, NO_CAST, NO_SHADOW, shade, tapered, toon, tube, uncast, vec, type Triple } from './parts';
import { blobMeshes, blobs, decal, fleck, oval, spot, streak, type Blob } from './surfaces';

const TAIL_JOINTS = 14;
const TAIL_STEP = 1.95;
const UPRIGHT = 1.1;
const swish = (t: number, base: THREE.Vector3, radii: Triple): THREE.Vector3[] => {
  const outwards = vec(-0.82, 0, -0.57);
  const [rx, ry, rz] = radii.map((r) => r + 3);
  const points = [base.clone()];
  for (let i = 1; i <= TAIL_JOINTS; i += 1) {
    const s = i / TAIL_JOINTS;
    const rise = -0.35 + 1.45 * Math.min(1, s / 0.6) ** 1.3;
    const swing = s * 0.62 * Math.sin((t - s * 0.32) * Math.PI * 2);
    const free = rise + swing + s ** 2 * 0.95 * flick(t - s * 0.08);
    const heading = free > UPRIGHT ? UPRIGHT + (free - UPRIGHT) * 0.4 : free;
    const next = points[i - 1].clone().addScaledVector(outwards, Math.cos(heading) * TAIL_STEP).add(vec(0, Math.sin(heading) * TAIL_STEP, 0));
    if (i > 3) {
      const level = Math.sqrt(Math.max(0, 1 - (next.y / ry) ** 2));
      const depth = Math.hypot(next.x / rx, next.z / rz);
      if (depth < level) next.set((next.x * level) / depth, next.y, (next.z * level) / depth);
    }
    points.push(next);
  }
  return points;
};

type CatCoat = { fur: string; nose: string; muzzle: string; stripes: string; halfWhite?: HalfWhite };
const CAT_COATS: readonly [CatCoat, ...CatCoat[]] = [
  { fur: '#91877c', nose: '#c0685a', muzzle: '#f7f4ef', stripes: '#352c27', halfWhite: { tan: '#c99f77', pale: '#c0ad97', iris: '#b3cf8e', ears: '#ccb6b0', whiskers: '#ffffff' } },
  { fur: '#e09a55', nose: '#cf6a55', muzzle: '#fbeedd', stripes: '#b0662a' },
  { fur: '#e6d3b8', nose: '#d98a80', muzzle: '#fff6e8', stripes: '#8a6a52' },
];
const TABBY_STRIPES: typeof HALF_WHITE_STRIPES = {
  face: (side) => [
    [[side * 0.2, 0.74], [side * 0.34, 1.05], [side * 0.62, 1.42]],
    [[side * 0.98, 0.2], [side * 1.25, 0.21], [side * 1.55, 0.1]],
    [[side * 1.05, -0.2], [side * 1.3, -0.22], [side * 1.55, -0.32]],
  ],
  flanks: [1.95, 2.35, 2.75],
};
const EARS_UP = { out: 7.6, up: 8.2, tilt: 0.3, turn: 0.35, fold: -0.06 };
const EARS_UNDER_HAT = { out: 9.9, up: 6.1, tilt: 0.98, turn: 0.5, fold: 0.5 };
const STRAIGHT_WHISKERS = [[-2.2, 0.5, 0], [-3.7, -0.9, 0]];

export const cat = inCoats(CAT_COATS, (coat, now) => {
  const { halfWhite } = coat;
  const stripes = halfWhite ? HALF_WHITE_STRIPES : TABBY_STRIPES;
  const whiskerColor = flat(halfWhite?.whiskers ?? shade(coat.fur, 0.5));
  const radii: Triple = [15, 13.2, 12.8];
  const front = blobs({ r: radii });
  const skin = toon(coat.fur);
  const stripe = toon(coat.stripes);
  const head = group(blobMeshes(skin, { r: radii }), ...(halfWhite ? [
    eyes(front, [-5.7, 5.7], 2.6, now, 3, halfWhite.iris, ROUND_EYES),
    ...halfWhiteFace(halfWhite, { front, stripe, white: coat.muzzle, now }),
  ] : [
    eyes(front, [-5.7, 5.7], 2.6, now, 2.6, '#6fbf4a'),
    cheeks(front, 9.8, -1.8),
    streak(radii, [[0, 0.64], [0, 1.1], [0, 1.75]], 0.82, stripe),
  ]));
  for (const side of [-1, 1]) {
    const ear = cuppedEar({ width: 5.6, height: 11.4, back: 4.6, hollow: 1.3, outside: coat.fur, inside: halfWhite?.ears ?? '#e9b3aa' });
    const { out, up, tilt, turn, fold } = now.hasHat ? EARS_UNDER_HAT : EARS_UP;
    ear.position.set(side * out, up, 2.6);
    ear.rotation.set(fold, side * turn, -side * tilt, 'YXZ');
    head.add(ear);
    const paths: Array<Array<[number, number]>> = [
      ...stripes.face(side),
      ...stripes.flanks.map((across): Array<[number, number]> => [[side * across, 0.95], [side * (across - 0.08), 0.45], [side * (across - 0.02), -0.12]]),
    ];
    for (const path of paths) head.add(streak(radii, path, 0.82, stripe));
    for (const [y, drop, arch] of halfWhite ? DROOPING_WHISKERS : STRAIGHT_WHISKERS) {
      head.add(tube([vec(side * 4.2, y, 12.9), vec(side * 8.6, y + drop * 0.5 + arch, 13.4), vec(side * 13, y + drop, 12.4)], 0.17, whiskerColor, NO_SHADOW));
    }
  }
  const muzzle: Blob[] = [{ at: [-2.2, -2.9, 11.3], r: [3.1, 2.5, 2.6] }, { at: [2.2, -2.9, 11.3], r: [3.1, 2.5, 2.6] }, { at: [0, -4.6, 10.7], r: [2.8, 1.9, 2.3] }];
  const snout = blobs(...muzzle);
  head.add(
    uncast(blobMeshes(toon(coat.muzzle), ...muzzle)),
    ...(halfWhite ? halfTanMuzzle(halfWhite, snout, coat.stripes) : []),
    decal(snout, 'M18.3 25.2C18.9 24.7 21.1 24.7 21.7 25.2 21.8 26 20.7 27.1 20 27.1 19.3 27.1 18.2 26 18.3 25.2z', flat(coat.nose), 0.42),
    wMouth(snout, -3.7, now.mood),
  );
  const root = vec(-6.5, -8.3, -7.5);
  const tail = new THREE.CatmullRomCurve3(swish(now.t, root, radii));
  const thickness = (along: number) => 2.1 - along * 0.35;
  const rear = group(tapered(tail, thickness, skin), band(tail, 0.86, 1, thickness, stripe), ball([1.84, 1.84, 1.84], stripe, tail.getPointAt(1)));
  for (const at of [0.42, 0.58, 0.72]) rear.add(band(tail, at, at + 0.06, thickness, stripe));
  const mould = withStump(moulded({ widerCrown: 0.05, widerSeat: -0.14, neck: 0.06, neckAt: -8, haunch: 0.5, back: -0.08 }), root, startOf(tail), 2.1, 6);
  const white = toon(coat.muzzle);
  return { group: group(head, pawFeet(skin, shade(coat.fur, 0.55), { boot: white }), rear), head, mould, rear, tail, root, ...limbs(coat.fur, [11, -7, 3.5], { kind: 'paw', pad: '#e39a94', bands: stripe, color: white }) };
});

const BUNNY_EARS_UP = { out: 5.6, up: 10, back: 0.4, tilt: 0.17, fold: -0.14 };
const BUNNY_EARS_BEHIND_HAT = { out: 6.4, up: 8.6, back: -6.4, tilt: 0.3, fold: -0.85 };
export const bunny = inCoats([
  { fur: '#b58a64', innerEar: '#f0b3b0', pale: '#ecdcc6' },
  { fur: '#c9c6c2', innerEar: '#f0b3b0', pale: '#f2f0ec' },
  { fur: '#dcb183', innerEar: '#f3bcb4', pale: '#fbeedb' },
], (coat, now) => {
  const { t, mood } = now;
  const front = blobs({ r: ROUND });
  const skin = toon(coat.fur);
  const head = group(
    ball(ROUND, skin),
    rims({ surface: front, xs: [-6, 6], y: 3, radius: 2.35, color: coat.pale, now }),
    eyes(front, [-6, 6], 3, now),
    cheeks(front, 10.2, -1.8),
    muzzleOf(coat.pale, '#d9808a', -3, 11.4, 2.8, mood),
    whiskers(shade(coat.fur, 0.5), -2.6, 12.9),
  );
  head.add(block([1.9, 1.7, 0.5], 0.2, flat('#ffffff'), vec(0, -5.3, 13.7), NO_CAST));
  for (const side of [-1, 1]) {
    const ear = cuppedEar({ width: 3.7, height: 17, back: 3, hollow: 1.1, outside: coat.fur, inside: coat.innerEar, outlineAt: (v) => Math.sin(Math.PI * (0.2 + 0.8 * v)) ** 0.75 });
    const { out, up, back, tilt, fold } = now.hasHat ? BUNNY_EARS_BEHIND_HAT : BUNNY_EARS_UP;
    ear.position.set(side * out, up, back);
    const swivel = side > 0 ? flick(t + 0.35) : 0;
    ear.rotation.set(fold, side * 0.35 + 0.5 * swivel, -side * tilt - 0.12 * swivel, 'YXZ');
    head.add(ear);
  }
  const rear = ball([4, 4.3, 3.8], toon(coat.pale), vec(-2, -5.4 + flick(t) * 1.1, -13.2));
  rear.rotation.z = flick(t) * 0.3;
  const mould = moulded({ widerCrown: -0.14, widerSeat: 0.3, neck: 0.08, neckAt: -2, tall: 1.04, haunch: 0.6 });
  return { group: group(head, rear, pawFeet(skin, shade(coat.fur, 0.55), { long: 2 })), head, mould, rear, root: vec(-2, -5.4, -11.5), ...limbs(coat.fur, [11, -7, 3.5], { kind: 'paw', pad: coat.pale }) };
});

const birdFeet = (color: string, x: number, top: number) => group(...[-x, x].map((at) => {
  const skin = toon(color);
  const ground = -16.6;
  return hinged(Math.sign(at), vec(at, top, 0), [
    tube([vec(at, top, 0), vec(at, ground + 0.6, 0.4)], 0.95, skin),
    ...[-0.62, 0, 0.62].map((turn) => tube([vec(at, ground, 0.4), vec(at + Math.sin(turn) * 3, ground + 0.35, 0.4 + Math.cos(turn) * 3), vec(at + Math.sin(turn) * 5.2, ground - 0.1, 0.4 + Math.cos(turn) * 5.2)], 0.72, skin)),
    tube([vec(at, ground, 0.4), vec(at, ground, -2.4)], 0.65, skin),
  ]);
}));

export const chick = inCoats([
  { down: '#f7d65f', wings: '#ecbb3f', belly: '#fdefb4', stripes: '' },
  { down: '#c99763', wings: '#a87a4c', belly: '#ecd2ab', stripes: '#7d5230' },
  { down: '#b9bec6', wings: '#969da8', belly: '#e6e9ed', stripes: '#7d8490' },
], (coat, now) => {
  const { t } = now;
  const front = blobs({ r: ROUND });
  const down = toon(coat.down);
  const head = group(ball(ROUND, down), decal(front, oval(20, 32.4, 7.8, 4.8), toon(coat.belly)), eyes(front, [-7, 7], 4, now), cheeks(front, 10.6, -1.2));
  const upper = tapered(curve([0, 0.4, 11.6], [0, 0.7, 14], [0, 0.3, 16.8]), (s) => 2.1 * (1 - s) ** 0.85 + 0.1, toon('#f09a3e'));
  upper.scale.x = 1.2;
  head.add(uncast(group(upper, tapered(curve([0, -0.9, 11.4], [0, -1, 13.4], [0, -0.7, 15.2]), (s) => 1.4 * (1 - s) ** 0.8 + 0.1, toon('#d47e2c')))));
  for (const [x, height, tilt] of [[-1.5, 3, 0.55], [0.2, 4.4, 0.05], [1.8, 2.8, -0.5]]) {
    head.add(tapered(curve([x * 0.5, 11.8, 0], [x, 12.6 + height * 0.5, -0.3], [x - tilt * 3 + flick(t) * 0.9, 12.6 + height, -1.4]), (s) => 1.25 * (1 - s) ** 0.6 + 0.12, down));
  }
  if (coat.stripes) {
    head.add(streak(ROUND, [[0, 0.95], [0, 1.5], [0, 2.2], [0, 2.9]], 1.5, toon(coat.stripes)));
    for (const side of [-1, 1]) head.add(streak(ROUND, [[side * 2.2, 1.0], [side * 2.45, 0.5], [side * 2.55, 0]], 0.95, toon(coat.stripes)));
  }
  const rear = tapered(curve([0, -2, -11.5], [0, -0.6, -14.6], [0, 1.6 + flick(t) * 1.2, -16.8]), (s) => 3 * (1 - s) ** 0.6 + 0.15, toon(coat.wings));
  const thighs = [-4.8, 4.8].map((x) => ball([3.4, 2.8, 3.4], down, vec(x, -11.4, 0)));
  const root = vec(0, -2, -11.5);
  const mould = withStump(moulded({ widerCrown: -0.16, widerSeat: 0.34, neck: 0.12, neckAt: -3.4, chest: 1.6, haunch: 0.35 }), root, vec(0, 1.4, -3.1), 3, 2);
  return { group: group(head, rear, ...thighs, birdFeet('#f09a3e', 4.8, -12)), head, mould, rear, root, ...limbs(coat.down, [11.8, -3.4, 1.5], { kind: 'fin' }), arm: toon(coat.wings), hang: 1.15 };
});

const DOG_SPOTS: ReadonlyArray<Triple> = [
  [0.35, 0.85, 1.5], [-0.5, 0.75, 1.1], [1.15, -0.25, 1.2], [-1.2, -0.3, 1.4], [-1.85, 0.3, 1.9], [1.85, 0.4, 1.7], [-1.75, -0.2, 1.2], [1.7, -0.3, 1.4],
  [-2.3, -0.1, 1.6], [2.35, 0, 1.8], [-2.6, 0.5, 1.5], [2.7, 0.6, 1.3], [3.1, 0.1, 1.7], [-2.1, 0.8, 1.2], [2.1, 0.9, 1.4], [3, 1, 1.2],
];
export const dog = inCoats([
  { fur: '#d9a35a', spots: '', muzzle: '#f6e2bf', ears: '#b37a38', points: '' },
  { fur: '#f6f4ef', spots: '#2a2a2a', muzzle: '#ffffff', ears: '#2a2a2a', points: '' },
  { fur: '#2f2b29', spots: '', muzzle: '#c98a4c', ears: '#2f2b29', points: '#c98a4c' },
], (coat, now) => {
  const { t, mood } = now;
  const front = blobs({ r: ROUND });
  const skin = toon(coat.fur);
  const pale = toon(coat.muzzle);
  const muzzle: Blob[] = [{ at: [0, -2.9, 11.2], r: [5.7, 4, 5.2] }, { at: [-2.4, -4, 12.6], r: [3.4, 2.8, 3.6] }, { at: [2.4, -4, 12.6], r: [3.4, 2.8, 3.6] }];
  const head = group(ball(ROUND, skin), uncast(blobMeshes(pale, ...muzzle)));
  if (coat.points) {
    head.add(
      rims({ surface: front, xs: [-5.8, 5.8], y: 3.7, radius: 2.35, color: '#8a6a4c', now: { mood, blink: 1 }, staysWhenShut: true }),
      spot(front, -5.8, 9.2, [1.9, 1.15, 0.4], toon(coat.points)),
      spot(front, 5.8, 9.2, [1.9, 1.15, 0.4], toon(coat.points)),
    );
  }
  head.add(eyes(front, [-5.8, 5.8], 3.7, now), cheeks(front, 10, -1.3));
  head.add(ball([2.5, 1.75, 1.5], flat('#231a16'), vec(0, -0.5, 16.2), NO_CAST), ball([0.8, 0.45, 0.3], flat('#ffffff', 0.55), vec(-0.7, 0.3, 17.4), NO_CAST));
  const pant = Math.sin(t * TAU * 4) * 0.25;
  head.add(ball([1.7, 2.3 + pant, 0.8], toon('#ec7f8c'), vec(0, -7.1 - pant, 14.4), NO_CAST), wMouth(blobs(...muzzle), -4.8, mood));
  const wag = (s: number) => Math.sin((t * 5 - s * 0.12) * TAU);
  for (const side of [-1, 1]) {
    const flap = group(ball([3, 1.8, 3.1], toon(coat.ears), vec(0, 0, 0.3)), ball([1.9, 6.8, 4.4], toon(coat.ears), vec(side * 1.7, -4.9, 0.5)));
    flap.position.set(side * 11.4, 9, 0.2);
    flap.rotation.z = side * (0.14 + wag(0) * 0.025);
    head.add(flap);
  }
  if (coat.spots) for (const [across, up, size] of DOG_SPOTS) head.add(fleck(ROUND, across, up, dot(size, toon(coat.spots))));
  const root = vec(-5.5, -4.5, -9.5);
  const tail = chain({ base: root, outwards: vec(-0.75, 0, -0.66), joints: 11, step: 1.75, bend: (s) => [0.2 + s * 0.95 + wag(s) * 0.34 * s, wag(s) * 0.75 * s] });
  const hasPlume = !coat.spots && !coat.points;
  const thickness = hasPlume ? (s: number) => 1.7 + 1.5 * Math.sin(Math.PI * s ** 1.5) - s * 0.5 : (s: number) => 2.2 * (1 - s * 0.6);
  const end = thickness(1);
  const sole = coat.points ? toon(coat.points) : undefined;
  const feet = pawFeet(skin, shade(coat.fur, coat.points ? 1.6 : 0.55), { sole });
  const rear = group(tapered(tail, thickness, skin), ball([end, end, end], skin, tail.getPointAt(1)));
  const mould = withStump(moulded({ boxy: 0.24, widerSeat: -0.2, neck: 0.07, neckAt: -7, chest: 1.6, back: 0.42, rearHeight: 0.72, rearWidth: 0.85, rearDrop: 3.6 }), root, startOf(tail), thickness(0.1), 5);
  const own = limbs(coat.fur, [11, -7, 3.5], { kind: 'paw', pad: coat.points ? '#5d4a42' : '#6b5550', color: coat.points ? toon(coat.points) : undefined });
  return { group: group(head, rear, feet), head, mould, rear, tail, root, ...own, arm: coat.points ? toon(shade(coat.fur, 1.5)) : own.arm, reach: 3, bend: 0.5 };
});
