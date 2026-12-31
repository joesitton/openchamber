import * as THREE from 'three';
import { FLOOR, type ModelLook } from './clips';
import { dropSheet } from './cloth';
import { DROPLET_COATS } from './elementals';
import { eyes, nowAt, wMouth, type SheetPoint } from './face';
import { airborne, puff } from './failedPlants';
import { beside, between, figure, reachOut, seatOf, STILL } from './figure';
import { fallingHat, type Landing } from './hat';
import { clamp, ease, lerp } from './motion';
import { ClosedOutline, eachPart, FilledOutline, flat, group, mesh, mixed, NO_SHADOW, toon, vec } from './parts';
import { blobs, streak, type Blob } from './surfaces';

const SHEET = { floor: FLOOR + 0.6, seconds: 1.42, moundAt: (time: number) => ({ rx: 12, ry: lerp(10.5, 7.5, ease(0.9, 1.6, time)), rz: 11, middle: -3 }) };
let sheetFall: ((s: number) => SheetPoint) | undefined;

const LIGHT_LAYERS = [{ size: 1.55, color: '#9fc4ff', opacity: 0.28 }, { size: 1, color: '#cfe2ff', opacity: 0.6 }, { size: 0.55, color: '#ffffff', opacity: 0.95 }];
const LIGHT_STEPS = 72;
const wispOfLight = (age: number, strength: number): THREE.Group => group(...LIGHT_LAYERS.map(({ size, color, opacity }, layer) => {
  const down: THREE.Vector2[] = [];
  const up: THREE.Vector2[] = [];
  for (let i = 0; i <= LIGHT_STEPS; i += 1) {
    const u = (i / LIGHT_STEPS) ** 2;
    const wide = 4.2 * size * (u < 0.22 ? Math.sqrt(Math.max(0, 1 - ((0.22 - u) / 0.22) ** 2)) : (1 - (u - 0.22) / 0.78) ** 1.4);
    const x = Math.sin(u * 5 - age * 16) * 3.6 * u;
    const y = 4.2 * size - u * (13 + 7 * size);
    down.push(new THREE.Vector2(x - wide, y));
    up.unshift(new THREE.Vector2(x + wide, y));
  }
  const glow = mesh(new FilledOutline(new ClosedOutline([...down, ...up])), flat(color, opacity * strength), NO_SHADOW);
  glow.position.z = layer * 0.4;
  return glow;
}));

const HAT_BY_SHEET: Landing = { at: [27, -16.2, -6], lean: -0.1, letsGo: 0.14, pop: 42, clearAfter: 0.14 };
export const drawFallenSheet = (pet: ModelLook, s: number): THREE.Group => {
  const fallenSheet = (hanging: SheetPoint): SheetPoint => {
    sheetFall ??= dropSheet({ hanging, ...SHEET });
    return sheetFall(Math.max(0, s - 0.14));
  };
  const look = figure(pet, 0.1, { isHatOff: true, mood: s > 0.12 ? { eyes: 'cross', fallenSheet } : {}, life: STILL, dull: ease(0.15, 1.15, s) * 0.35 });
  const root = group(look.group);
  if (pet.hasHat) root.add(fallingHat(pet.kind, s, HAT_BY_SHEET));
  if (s < 0.24) reachOut(root, look, between(beside(look), (side) => vec(side * 7, -7, 0), ease(0.04, 0.22, s)));
  const age = airborne(s, 0.95, 1.95);
  if (age !== null) {
    const light = wispOfLight(age, Math.min(1, age * 6) * Math.min(1, (1 - age) * 2.5));
    light.position.set(Math.sin(age * 9) * 4 * ease(0.25, 0.7, age), -9 + 43 * age, -9);
    light.scale.set(ease(-0.1, 0.25, age), ease(-0.05, 0.4, age), 1);
    root.add(light);
  }
  return root;
};

const DROP_PROFILE = [[-14.2, 0], [-13, 7.8], [-9.4, 12.8], [-3.6, 14.2], [2.6, 12.2], [8.8, 8]];
const dropRadius = (y: number): number => {
  const i = DROP_PROFILE.findIndex(([height]) => height >= y);
  if (i < 0) return 8;
  if (i === 0) return 0;
  const [[y0, r0], [y1, r1]] = [DROP_PROFILE[i - 1], DROP_PROFILE[i]];
  return lerp(r0, r1, (y - y0) / (y1 - y0)) + 0.35;
};
const DROP_BOTTOM = -14.2;
const pooled = (p: THREE.Vector3): THREE.Vector3 => {
  const h = p.y - DROP_BOTTOM;
  const wide = Math.hypot(p.x, p.z);
  if (h < 1 && wide < 0.05) return vec(0, DROP_BOTTOM, 0);
  const around = Math.atan2(p.x, p.z);
  const out = h < 6 ? lerp(0.985, 0.93, clamp((h - 1.2) / 4.8)) : 0.93 * clamp(1 - (h - 6) / 19) ** 1.6;
  const edge = 1 + 0.09 * Math.sin(around * 2 + 0.6) + 0.075 * Math.sin(around * 3 - 0.9) + 0.04 * Math.sin(around * 5 + 0.4);
  const lift = h < 21 ? Math.max(0, wide - dropRadius(p.y)) : 0;
  return vec(Math.sin(around) * out * 28 * edge, DROP_BOTTOM + 0.35 * Math.sqrt(1 - out * out) + lift * 0.6, Math.cos(around) * out * 13.5 * edge - 3.5 * (1 - out * out));
};
const LETS_GO = 0.14;
const FALL = 95;
const spilling = (s: number) => (p: THREE.Vector3): THREE.Vector3 => {
  const to = pooled(p);
  const y = Math.max(to.y, p.y - FALL * Math.max(0, s - LETS_GO) ** 2);
  const landed = LETS_GO + Math.sqrt(Math.max(0, p.y - to.y) / FALL);
  const run = s > landed ? 1 - Math.exp(-(s - landed) * 5.5) : 0;
  return vec(lerp(p.x, to.x, run), y, lerp(p.z, to.z, run));
};
const flattenLight = (root: THREE.Object3D, spilt: number): void => eachPart(root, (part) => {
  if (spilt > 0.5) part.receiveShadow = false;
  if (part.material.vertexColors) Object.assign(part.material, { transparent: true, opacity: 1 - 0.3 * spilt });
  const { normal } = part.geometry.attributes;
  const n = vec(0, 0, 0);
  for (let i = 0; i < normal.count; i += 1) {
    n.fromBufferAttribute(normal, i).lerp(vec(-0.2, 0.8, 0.55), spilt).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
});
const ringsOnWater = (s: number, color: string): THREE.Object3D[] => [0.6, 0.95].flatMap((from) => {
  const age = airborne(s, from, 1.3);
  if (age === null) return [];
  const far = 0.15 + 0.68 * (1 - (1 - age) ** 2);
  const ring = mesh(new THREE.RingGeometry(far - 0.022, far, 72), flat(color, 0.75 * (1 - age)), NO_SHADOW);
  ring.renderOrder = 5;
  ring.material.depthWrite = false;
  ring.rotation.x = -Math.PI / 2;
  ring.scale.set(25, 12, 1);
  ring.position.set(0, -13.6, -1.5);
  return [ring];
});
const HAT_ON_WATER: Landing = { at: [17, -13.6, -5.5], lean: -0.14, letsGo: LETS_GO, pop: 42, clearAfter: 0.27 };
export const drawSpilt = (pet: ModelLook, s: number): THREE.Group => {
  const spilt = ease(0.2, 0.85, s);
  const coat = DROPLET_COATS[pet.coat] ?? DROPLET_COATS[0];
  const look = figure(pet, 0.1, {
    isHatOff: true, mood: { eyes: s > 0.2 ? 'shut' : undefined, wilt: spilt, since: s }, life: STILL, dull: spilt * 0.25, dye: new THREE.Color(coat.deep),
    warp: s > LETS_GO ? spilling(s) : undefined, legs: (leg) => { leg.scale.setScalar(Math.max(0.01, 1 - ease(0.1, 0.35, s))); },
  });
  if (spilt > 0 && look.tips) flattenLight(look.tips, spilt);
  look.group.add(group(...ringsOnWater(s, coat.shine)));
  if (pet.hasHat) look.group.add(fallingHat(pet.kind, s, HAT_ON_WATER));
  const tip = 0.36 * spilt;
  const bottom = vec(0, -DROP_BOTTOM, 0);
  look.group.position.y = seatOf(pet.kind) * ease(0.1, 0.35, s);
  look.group.position.add(bottom.clone().applyAxisAngle(vec(1, 0, 0), tip).sub(bottom)).add(vec(0, 13.5 * Math.sin(tip), 0));
  look.group.rotation.x = tip;
  const root = group(look.group);
  if (s < 0.34) reachOut(root, look, between(beside(look), (side) => vec(side * 6, -9, 2), ease(0.08, 0.32, s)));
  return root;
};

const COAL = { r: [12.4, 8.6, 10.4] } satisfies Blob;
const CRACKS = [[[-1.2, 0.7], [-1, 0.35], [-1.25, 0]], [[0.25, 1], [0.05, 0.78], [0.3, 0.6]], [[1.3, 0.3], [1, 0.05], [1.2, -0.35]], [[-0.55, -0.55], [-0.25, -0.75], [0.1, -0.6]]] as const;
const coalOf = (glow: number, heat: number): THREE.Group => {
  const [rx, ry, rz] = COAL.r;
  const front = blobs(COAL);
  const lump = mesh(new THREE.SphereGeometry(1, 72, 48), toon(mixed('#574d49', '#b5532c', heat)));
  const { position } = lump.geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const p = vec(0, 0, 0).fromBufferAttribute(position, i);
    const rough = 1 + (0.05 * Math.sin(p.x * 7 + 1) * Math.cos(p.y * 6) + 0.04 * Math.sin(p.z * 9 + p.y * 4)) * clamp(1.2 - p.z);
    position.setXYZ(i, p.x * rx * rough, p.y * ry * rough, p.z * rz * rough);
  }
  lump.geometry.computeVertexNormals();
  const ember = flat(mixed('#4a2a1e', '#ff8a34', glow));
  const asleep = nowAt(0, { eyes: 'shut', ink: '#ffb070' });
  return group(
    lump,
    ...CRACKS.map((path) => streak([rx + 0.5, ry + 0.5, rz + 0.5], path, 0.5, ember)),
    eyes(front, [-4.6, 4.6], 1, asleep, 2.1),
    wMouth(front, -3, asleep.mood),
  );
};
const HAT_ON_COAL: Landing = { at: [0, -1.2, -1], lean: 0.1, letsGo: 0.35 };
const ROCK_FACE_SHOWS = 0.42;
export const drawBurntOut = (pet: ModelLook, s: number): THREE.Group => {
  const root = group();
  if (pet.hasHat) root.add(fallingHat(pet.kind, s, HAT_ON_COAL));
  const burnt = ease(0.2, 1.05, s);
  const lift = 2.8 * (1 - burnt);
  if (burnt < 0.98) {
    const look = figure(pet, (s * 1.3) % 1, { isHatOff: true, mood: { eyes: s > 0.12 ? 'shut' : undefined, isFaceless: burnt > ROCK_FACE_SHOWS }, life: STILL });
    const fire = group(look.group);
    const pulledIn = clamp(burnt / 0.45);
    if (pulledIn < 1) reachOut(fire, look, between(beside(look), (side) => vec(side * 8, -8, 0), pulledIn));
    const wide = 1 - 0.5 * burnt ** 2.5;
    const high = 1 - 0.86 * burnt;
    fire.scale.set(wide, high, wide * (1 - 0.32 * ease(0.15, ROCK_FACE_SHOWS, burnt)));
    fire.position.y = -14.6 * (1 - high) + lift - 2.8;
    root.add(fire);
  }
  if (burnt > 0) {
    const coal = coalOf(0.35 + 0.65 * Math.exp(-Math.max(0, s - 1) * 0.6) * (0.85 + 0.15 * Math.sin(s * 6)), 1 - ease(0.7, 1.7, s));
    coal.position.y = FLOOR + 8.4 + lift;
    root.add(coal);
  }
  for (let i = 0; i < 6; i += 1) {
    const age = airborne(s, 0.85 + i * 0.36, 1.6);
    if (age !== null) root.add(group(...puff(vec(Math.sin(age * 5 + i) * 3 + (i % 2 ? 1.6 : -1.6), age * 30, 2), 1.6 + age * 3.2, '#a7a19b', 0.55 * Math.sin(Math.PI * Math.sqrt(age)))));
  }
  return root;
};
