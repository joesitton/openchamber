import * as THREE from 'three';
import { chain, cone, dot, ribbon, rims } from './animalParts';
import { moulded, startOf, withStump } from './bending';
import { cheeks, eyes, lidDrop, smile } from './face';
import { hinged, inCoats, limbs, pawFeet } from './look';
import { flick, TAU } from './motion';
import { ball, curve, flat, group, INK, mesh, NO_CAST, shade, tapered, toon, tube, uncast, vec, type Part, type Triple } from './parts';
import { blobMeshes, blobs, decal, fleck, line, oval, slab, spot, streak, type Blob } from './surfaces';

const FROG_SPOTS: ReadonlyArray<Triple> = [
  [0, 0.95, 1.5], [-1.45, 0.2, 1.7], [1.45, 0.25, 1.6], [-1.75, 0.65, 1.3], [1.8, 0.7, 1.4], [-2.1, 0.1, 1.9], [2.1, 0.15, 1.7], [-2.4, 0.6, 1.7], [2.5, 0.55, 1.5],
  [3.1, 0.2, 2], [-2.7, -0.2, 1.4], [2.75, -0.2, 1.5], [3.1, 0.9, 1.4], [-1.4, -0.2, 1.1], [1.42, -0.2, 1.1], [0.35, 1.25, 1.1], [-1.2, 1.05, 1.1],
];
export const frog = inCoats([
  { skin: '#6fb24a', spots: '', belly: '#d5e8a4', dark: '#4a5a2c' },
  { skin: '#3f8fd6', spots: '#1c2f52', belly: '#8cc4f0', dark: '#1c2f52' },
  { skin: '#e3a83a', spots: '', belly: '#f8e2a2', dark: '#8a5a1c' },
], (coat, now) => {
  const { t, mood } = now;
  const radii: Triple = [15.5, 11.8, 12.8];
  const body: Blob = { at: [0, -1.2, 0], r: radii };
  const front = blobs(body);
  const skin = toon(coat.skin);
  const throat = ball([8.4, 4.6, 4.6 + Math.sin(t * TAU * 3) * 0.45], toon(coat.belly), vec(0, -7.4, 7.6), NO_CAST);
  const head = group(blobMeshes(skin, body), throat, cheeks(front, 11.6, 0.4), smile(front, 0.6, 8.4, 3.2, mood, 0.55));
  const marks = group();
  marks.position.y = -1.2;
  for (const side of [-1, 1]) {
    const bump: Blob = { at: [side * 8.2, 9.8, 3], r: [6, 6, 6] };
    const lens = blobs(bump);
    head.add(blobMeshes(skin, bump), rims({ surface: lens, xs: [side * 8.8], y: 10.6, radius: 2.75, color: '#e9b93c', now }), eyes(lens, [side * 8.8], 10.6, now, 2.75), spot(front, side * 1.3, 4, [0.5, 0.4, 0.3], toon(coat.dark)));
    if (!coat.spots) marks.add(streak(radii, [[side * 0.9, 0.52], [side * 1.4, 0.36], [side * 1.95, 0.12], [side * 2.4, -0.2]], 1.15, toon(coat.dark)));
  }
  if (coat.spots) for (const [across, up, size] of FROG_SPOTS) marks.add(fleck(radii, across, up, dot(size, toon(coat.spots))));
  head.add(marks);
  const legs = group();
  for (const side of [-1, 1]) {
    const thigh = ball([4.4, 5.4, 6.6], skin, vec(side * 11.4, -10.4, -4.4));
    thigh.rotation.z = side * 0.25;
    const parts: THREE.Object3D[] = [thigh, tube([vec(side * 11.6, -14.4, -6), vec(side * 9.6, -15.6, 0.6)], 1.7, skin)];
    for (const turn of [-0.45, 0.05, 0.55]) {
      const tip = vec(side * (9.6 + Math.sin(turn) * 6), -16.4, 0.8 + Math.cos(turn) * 6);
      parts.push(tube([vec(side * 9.6, -15.7, 0.4), vec(side * (9.6 + Math.sin(turn) * 3.4), -15.9, 0.8 + Math.cos(turn) * 3.4), tip], 0.85, skin), ball([1.45, 0.95, 1.45], skin, tip));
    }
    legs.add(hinged(side, vec(side * 10.6, -9.6, -2), parts));
  }
  const mould = moulded({ widerCrown: -0.1, widerSeat: 0.18, tall: 0.9, back: 0.3, rearHeight: 0.62, rearDrop: 4.5 });
  return { group: group(head, legs), head, mould, rear: group(), root: vec(0, 0, 0), ...limbs(coat.skin, [11, -7, 4.5], { kind: 'splayed', length: 3.1, radius: 0.72, tip: 1.2 }), hang: 1 };
});

const BIB = 'M20 15.5c2.6-3.2 9.2-2.8 10.3 2.6 1.4 6.5-.4 14.8-10.3 19.4-9.9-4.6-11.7-12.9-10.3-19.4 1.1-5.4 7.7-5.8 10.3-2.6z';
const GOLD_PATCHES = ['M9.8 17.6C7.6 19 7 23.6 8.8 27.8 9.4 24 9.2 20.6 9.8 17.6z', 'M30.2 17.6C32.4 19 33 23.6 31.2 27.8 30.6 24 30.8 20.6 30.2 17.6z'];
export const penguin = inCoats([
  { coat: '#2f3441', feet: '#eb9a3c', belly: '#f5f4ef', beak: '#eb9a3c', gold: '#f6bf45' },
  { coat: '#4f78a6', feet: '#e8a3a8', belly: '#eef3f6', beak: '#eb9a3c', gold: '' },
  { coat: '#8d9199', feet: '#3a3f48', belly: '#f7f7f5', beak: '#3a3f48', gold: '' },
], (coat, now) => {
  const { t } = now;
  const body: Blob = { at: [0, 0.8, 0], r: [14, 15.6, 13] };
  const front = blobs(body);
  const head = group(blobMeshes(toon(coat.coat), body), decal(front, BIB, toon(coat.belly)));
  if (coat.gold) for (const patch of GOLD_PATCHES) head.add(decal(front, patch, toon(coat.gold), 0.2));
  head.add(eyes(front, [-5, 5], 4, now, 2.2), cheeks(front, 7.8, -0.8));
  const upper = tapered(curve([0, 0.4, 11.4], [0, 0.7, 14.6], [0, 0.2, 17.2], [0, -0.9, 18.6]), (s) => 1.8 * (1 - s) ** 0.6 + 0.14, toon(coat.beak));
  upper.scale.x = 1.1;
  head.add(uncast(group(upper, tapered(curve([0, -0.8, 11.4], [0, -0.9, 14], [0, -0.9, 16.4]), (s) => 1.2 * (1 - s) ** 0.65 + 0.1, toon(shade(coat.beak, 0.78))))));
  const feet = group();
  for (const x of [-5.4, 5.4]) {
    feet.add(hinged(Math.sign(x), vec(x, -12.6, 1), [
      ball([3.4, 1.5, 4], toon(coat.feet), vec(x, -15.6, 2)),
      ...[-0.42, 0, 0.42].map((turn) => tube([vec(x, -15.5, 2), vec(x + Math.sin(turn) * 5.4, -16.1, 2 + Math.cos(turn) * 5.4)], 1.05, toon(coat.feet))),
    ]));
  }
  const wag = Math.sin(t * TAU * 2) * 1.5 + flick(t) * 2.5;
  const rear = tapered(curve([-1, -10.5, -9], [-3 + wag * 0.3, -13.6, -13], [-5 + wag, -15.6, -17.6]), (s) => 3 * (1 - s) ** 0.7 + 0.2, toon(coat.coat));
  const root = vec(-1, -10.5, -9);
  const mould = withStump(moulded({ widerCrown: -0.07, widerSeat: 0.26, neck: 0.07, neckAt: 1, tall: 1.14, chest: 1.4, back: -0.14, haunch: 0.24 }), root, vec(-2, -3.1, -4), 3, 3.5);
  return { group: group(head, feet, rear), head, mould, rear, root, ...limbs(coat.coat, [11.6, -2.6, 2.5], { kind: 'fin' }), hang: 1.1 };
});

const AXOLOTL_SPECKS: ReadonlyArray<Triple> = [
  [-1.3, 0.5, 0.8], [1.35, 0.55, 0.7], [-0.35, 0.75, 0.7], [0.4, 0.9, 0.8], [-1.7, 0.1, 0.9], [1.8, 0.2, 0.8],
  [-1.55, -0.3, 0.7], [-2.2, 0.5, 0.9], [2.2, 0.4, 0.9], [0.05, 1.2, 0.7], [-2.6, 0, 0.8], [2.6, 0.1, 0.8],
];
const GILLS: ReadonlyArray<Triple> = [[6, 7.6, 6.2], [2.2, 8.8, 2.4], [-1.6, 7.6, -1.4]];
export const axolotl = inCoats([
  { skin: '#f4b3c2', frills: '#e46f90', belly: '#fbd9e1', specks: '' },
  { skin: '#7d7a5e', frills: '#6b4650', belly: '#a9a684', specks: '#5b5940' },
  { skin: '#f1d37c', frills: '#e39a52', belly: '#fbeab8', specks: '' },
], (coat, now) => {
  const { t, mood } = now;
  const radii: Triple = [15.6, 11.8, 12.6];
  const front = blobs({ r: radii });
  const skin = toon(coat.skin);
  const feather = toon(coat.frills);
  const head = group(ball(radii, skin), decal(front, oval(20, 32.4, 8.4, 3.9), toon(coat.belly)), eyes(front, [-8.2, 8.2], 1.8, now, 1.95), cheeks(front, 11.2, -1.8), smile(front, -1.4, 6.6, 2.2, mood));
  for (const side of [-1, 1]) for (const [k, [y, reach, rise]] of GILLS.entries()) {
    const x = side * 15.6 * Math.sqrt(1 - (y / 11.8) ** 2) * 0.92;
    const waft = Math.sin((t - k * 0.13) * TAU) * 1.3;
    const stalk = curve([x, y, -1], [x + side * reach * 0.5, y + rise * 0.45 + waft * 0.3, -2.4], [x + side * reach, y + rise + waft, -4.6]);
    head.add(tapered(stalk, (s) => 1.5 * (1 - s * 0.65), skin), ball([0.55, 0.55, 0.55], skin, stalk.getPointAt(1)));
    for (const s of [0.28, 0.42, 0.56, 0.7, 0.84, 0.97]) {
      const at = stalk.getPointAt(s);
      const size = 2.9 * Math.sin(Math.PI * (0.25 + s * 0.6));
      for (const way of [1, -1]) head.add(tube([at, at.clone().add(vec(side * size * 0.45, way * size, -0.5))], 0.5, feather));
    }
  }
  if (coat.specks) for (const [across, up, size] of AXOLOTL_SPECKS) head.add(fleck(radii, across, up, dot(size, toon(coat.specks))));
  const root = vec(-5, -5.5, -7);
  const trail = (s: number) => Math.sin((t - s * 0.45) * TAU);
  const tail = chain({ base: root, outwards: vec(-0.8, 0, -0.6), joints: 12, step: 1.75, bend: (s) => [-0.1 + s * 0.35 + trail(s) * 0.3 * s, trail(s) * 0.55 * s] });
  const fin = (s: number) => 4.6 * Math.sin(Math.PI * (0.12 + s * 0.88)) ** 0.7;
  const feet = group(...[-6, 6].map((x) => hinged(Math.sign(x), vec(x, -9, 1), [
    tube([vec(x, -9, 1), vec(x, -14.6, 1)], 2.3, skin),
    ball([2.7, 1.6, 2.7], skin, vec(x, -15.6, 1.8)),
    ...[-0.6, 0, 0.6].map((turn) => tube([vec(x, -15.7, 2), vec(x + Math.sin(turn) * 5, -16.4, 2 + Math.cos(turn) * 5)], 0.75, skin)),
  ])));
  const rear = group(tapered(tail, (s) => 3.8 * (1 - s) ** 0.8 + 0.2, skin), ribbon(tail, (s) => fin(s) + 0.4, (s) => fin(s) * 0.75, toon(coat.belly, THREE.DoubleSide)));
  const mould = withStump(moulded({ widerCrown: 0.06, widerSeat: -0.16, tall: 0.94, back: 0.4, rearHeight: 0.5, rearWidth: 0.6, rearDrop: 3 }), root, startOf(tail), 3.8, 5);
  return { group: group(head, feet, rear), head, mould, rear, tail, root, ...limbs(coat.skin, [11.6, -6.6, 3.5], { kind: 'splayed', length: 2.4, radius: 0.62, tip: 0.66 }), hang: 1.2, raise: vec(13, 11, 9) };
});

const twoTone = (color: string, pale: string): THREE.MeshToonMaterial => {
  const material = toon(color);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.paleColor = { value: new THREE.Color(pale) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float pale;\nvarying float vPale;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPale = pale;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 paleColor;\nvarying float vPale;')
      .replace('#include <opaque_fragment>', `float edge = max(fwidth(vPale), 1e-4);
        outgoingLight = mix(outgoingLight, paleColor * 0.94, smoothstep(-edge, edge, vPale));
        #include <opaque_fragment>`);
  };
  return material;
};
const markPale = (part: Part, toBody: (point: THREE.Vector3) => THREE.Vector3, lineAt: (z: number) => number): void => {
  const { position } = part.geometry.attributes;
  const pale = Array.from({ length: position.count }, (_, i) => {
    const at = toBody(vec(0, 0, 0).fromBufferAttribute(position, i));
    return lineAt(at.z) - at.y;
  });
  part.geometry.setAttribute('pale', new THREE.Float32BufferAttribute(pale, 1));
};

const TOP_FIN = 'M27 14.5C25.6 9 21.6 5 16 3.6 15 3.4 14.4 4 14.8 5 16.2 8.4 16 11.4 14.6 14.5z';
const TAIL_FIN = 'M21.5 22.2C18 19 14.5 13.5 9.6 8.6 10.6 15.4 13 20.6 15.8 24.6 14.4 27.2 13.4 30.4 13.4 34 17 32 20 29 21.5 26.6z';
const FIN_ON_TOP = { up: 9.4, back: -1.6, size: 1, lean: 0 };
const FIN_BEHIND_HAT = { up: 5, back: -9, size: 0.85, lean: -0.5 };
const topFinOf = (skin: THREE.MeshToonMaterial, { up, back, size, lean }: typeof FIN_ON_TOP): Part => {
  const fin = slab(TOP_FIN, 2.6, skin, [20, 14.5], 1.1);
  const { position } = fin.geometry.attributes;
  for (let i = 0; i < position.count; i += 1) position.setZ(i, position.getZ(i) * Math.sqrt(Math.max(0.03, 1 - (Math.max(0, position.getY(i)) / 12.2) ** 2)));
  fin.geometry.computeVertexNormals();
  fin.rotation.set(lean, -Math.PI / 2, 0);
  fin.position.set(0, up, back);
  fin.scale.setScalar(size);
  return fin;
};
export const hammerhead = inCoats([
  { skin: '#8a9eae', belly: '#eef2f5', fins: '#62778a' },
  { skin: '#a39a8a', belly: '#f3efe6', fins: '#7a705f' },
  { skin: '#6f86a0', belly: '#e6edf3', fins: '#4d6380' },
], (coat, now) => {
  const { t, mood } = now;
  const radii: Triple = [11.8, 12, 12.6];
  const front = blobs({ r: radii });
  const skin = toon(coat.skin);
  const bar = mesh(new THREE.CapsuleGeometry(4.2, 29, 12, 28), skin);
  bar.rotation.z = Math.PI / 2;
  bar.scale.x = 0.76;
  bar.position.set(0, 6.4, 5.4);
  const lobes = [[-9, 5], [0, 4.6], [9, 5]].map(([x, width]) => ball([width, 2.9, 2.6], skin, vec(x, 6.4, 8)));
  const fin = topFinOf(skin, now.hasHat ? FIN_BEHIND_HAT : FIN_ON_TOP);
  const trunk = ball(radii, twoTone(coat.skin, coat.belly));
  const head = group(trunk, bar, ...lobes, fin, cheeks(front, 7.6, 0, '#b0405a'), smile(front, -3.4, 3.8, 1.7, mood));
  for (const side of [-1, 1]) {
    head.add(eyes(blobs({ at: [side * 14.5, 6.4, 5.4], r: [4.2, 3.2, 4.2] }), [side * 15.8], 6.5, now, 2));
    for (const across of [1.3, 1.48, 1.66]) head.add(streak([radii[0] + 0.45, radii[1] + 0.45, radii[2] + 0.45], [[side * across, 0.2], [side * (across + 0.04), 0.02], [side * across, -0.16]], 0.36, toon(coat.fins)));
  }
  const root = vec(-2, -3, -8);
  const outwards = vec(-0.78, 0, -0.63);
  const sweep = (s: number) => Math.sin((t - s * 0.22) * TAU) * 0.42 * s;
  const tail = chain({ base: root, outwards, joints: 8, step: 1.55, bend: (s) => [-0.22 + s * 0.25, sweep(s)] });
  const along = outwards.clone().applyAxisAngle(vec(0, 1, 0), sweep(1) * 1.5);
  const tailFin = slab(TAIL_FIN, 0.9, toon(coat.fins), [21, 24.5], 0.5);
  tailFin.rotation.y = Math.atan2(along.z, -along.x);
  tailFin.scale.setScalar(0.72);
  tailFin.position.copy(tail.getPointAt(1));
  const mould = moulded({ widerSeat: -0.14, tall: 0.92, back: 0.45, rearHeight: 0.45, rearWidth: 0.55, rearDrop: 1 });
  const flank = new THREE.CatmullRomCurve3([vec(0, -1.2, -2).sub(mould(root)).add(root), tail.points[4], tail.points[6], tail.points[8]]);
  const flanks = tapered(flank, (s) => 1.5 + 9 * (1 - s ** 1.6), twoTone(coat.skin, coat.belly));
  const shift = mould(root).sub(root);
  const end = flank.getPointAt(1).add(shift);
  const bellyLine = (z: number) => -5.1 + (end.y - 0.3 + 5.1) * Math.min(1, Math.max(0, (z + 1) / (end.z + 1)));
  markPale(trunk, (p) => mould(p.multiply(trunk.scale)), bellyLine);
  markPale(flanks, (p) => p.add(shift), bellyLine);
  const rear = group(flanks, tailFin);
  return {
    group: group(head, rear), head, mould, rear, root, ...limbs(coat.skin, [9.4, -5, 2.5], { kind: 'fin' }), arm: toon(coat.fins),
    floats: true, glance: 0.95, bend: 0.7, eyeEdge: 0.5, raise: vec(13, 7, 11),
  };
});

const CLAWS = '#f1ead6';
export const alligator = inCoats([
  { skin: '#6f9a4a', iris: '#e3c24a', belly: '#cfdc9a', plates: '#3f5f2c' },
  { skin: '#ece5d6', iris: '#e8798d', belly: '#fbf7ee', plates: '#c4b398' },
  { skin: '#4a5b44', iris: '#d9b13c', belly: '#9eac88', plates: '#283625' },
], (coat, now) => {
  const { t, blink, mood } = now;
  const radii: Triple = [14.4, 11.8, 12.4];
  const body: Blob = { at: [0, -0.8, 0], r: radii };
  const snout: Blob[] = [{ at: [0, -3.4, 9.6], r: [9.4, 4.6, 7] }, { at: [0, -3, 13.4], r: [7.4, 3.9, 4.6] }];
  const front = blobs(body, ...snout);
  const lip = blobs(...snout);
  const skin = toon(coat.skin);
  const ridge = toon(coat.plates);
  const chin = ball([8.6, 3.2, 7.4], toon(coat.belly), vec(0, -5.6, 9.6), NO_CAST);
  const head = group(blobMeshes(skin, body, ...snout), chin, decal(blobs(body), oval(20, 34.8, 7.6, 2.4), toon(coat.belly)), cheeks(front, 11, 0.4));
  for (const side of [-1, 1]) {
    const bump: Blob = { at: [side * 6.4, 8.8, 3.6], r: [4.5, 4.6, 4.6] };
    const lens = blobs(bump);
    head.add(blobMeshes(skin, bump));
    if (mood.eyes) head.add(eyes(lens, [side * 6.8], 9.4, now));
    else {
      const low = 9.4 - lidDrop(2.1, blink);
      head.add(spot(lens, side * 6.8, low, [2.9, 2.9 * blink, 0.7], flat(coat.iris)), spot(lens, side * 6.8, low, [0.95, 2.35 * blink, 0.4], flat(INK), 0.55));
      if (blink === 1) head.add(spot(lens, side * 6.8 + 0.8, 10.7, [0.75, 0.75, 0.25], flat('#ffffff'), 0.85));
    }
    head.add(ball([1.7, 1.2, 1.6], skin, vec(side * 2.7, 0.2, 15.4)), ball([0.7, 0.45, 0.5], flat(INK), vec(side * 2.8, 0.7, 16.7), NO_CAST));
  }
  const lipRise = (x: number) => (Math.abs(x) / 9) ** 3 * 1.7;
  head.add(line(lip, [-9, -6.4, -3.2, 0, 3.2, 6.4, 9].map((x) => [x, -3.8 + lipRise(x)] as const), 0.42, flat(INK), 0.1));
  for (const x of [-7, -4.6, -1.6, 1.6, 4.6, 7]) head.add(decal(lip, `M${19.2 + x} ${28.4 - lipRise(x)}h1.6l-.8 1.7z`, flat('#ffffff'), 0.35));
  const plates = group();
  plates.position.y = -0.8;
  for (const [offset, size] of [[0.22, 1.5], [0.66, 1.25]]) for (const side of [-1, 1]) for (const up of [1.05, 0.72, 0.4, 0.08, -0.24]) {
    const plate = cone(size, size * 1.35, 14, ridge);
    plate.rotation.x = Math.PI / 2;
    plates.add(fleck(radii, Math.PI + (side * offset) / Math.max(0.5, Math.cos(up)), up, group(plate), size * 0.4));
  }
  head.add(plates);
  const root = vec(-4, -7.6, -7.5);
  const sweep = (s: number) => Math.sin((t - s * 0.25) * TAU) * 0.6 * s;
  const tail = chain({ base: root, outwards: vec(-0.8, 0, -0.6), joints: 12, step: 1.8, bend: (s) => [s < 0.45 ? -0.5 + s * 1.1 : 0.02 + (s - 0.45) * 0.45, sweep(s)] });
  const thickness = (s: number) => 5.4 * (1 - s) ** 0.8 + 0.35;
  const crest = [0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.89].map((s) => {
    const size = 1.55 * (1 - s * 0.45);
    const plate = cone(size, size * 1.7, 14, ridge);
    plate.position.copy(tail.getPointAt(s)).add(vec(0, thickness(s) + size * 0.45, 0));
    return plate;
  });
  const rear = group(tapered(tail, thickness, skin), ...crest);
  const mould = withStump(moulded({ widerCrown: -0.06, widerSeat: 0.1, tall: 0.88, back: 0.4, rearHeight: 0.6, rearWidth: 0.8, rearDrop: 3.5 }), root, startOf(tail), 5.4, 6);
  return {
    group: group(head, rear, pawFeet(skin, shade(coat.skin, 0.5), { claw: CLAWS })), head, mould, rear, tail, root,
    ...limbs(coat.skin, [11, -7, 3.5], { kind: 'splayed', length: 2.2, radius: 0.95, tip: 0.95, claw: CLAWS }), reach: 4, bend: 0.4,
  };
});
