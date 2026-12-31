import * as THREE from 'three';
import { cheeks, eyes, wMouth } from './face';
import { painted } from './grid';
import { foliage, GOLDEN_ANGLE, leaf, planted, pot, potFace } from './leaves';
import { feet, inCoats, limbs, standing } from './look';
import { clamp, lerp, smooth, sway, TAU } from './motion';
import { ball, curve, group, mesh, mixed, NO_CAST, shade, tapered, toon, vec } from './parts';
import { line, turned } from './surfaces';

const SEATED_GROUND = -13;

export const sprout = inCoats([
  { seed: '#d8b482', green: '#6cab42', marks: '#a98252' },
  { seed: '#d56a86', green: '#5b9a4a', marks: '#a8455f' },
  { seed: '#e08a3c', green: '#7dbb4a', marks: '#b3621f' },
], (coat, now) => {
  const { t, mood: { wilt = 0, since = 0 }, hasHat } = now;
  const body = turned([[0, 14.2], [2.4, 13.6], [6.6, 11], [11.2, 5.6], [14, -1.4], [13.6, -7.4], [9.6, -12], [0, -13.6]], toon(coat.seed));
  const front = body.surface;
  const top = group(body.made, eyes(front, [-5.6, 5.6], 0.6, now), cheeks(front, 10.2, -3.8), wMouth(front, -5, now.mood));
  for (let i = 0; i < 9; i += 1) {
    const split = line(front, [[0, 12.8], [0.3, 10.4], [0, i % 2 ? 7.6 : 5.6]], 0.36, toon(coat.marks), -0.12);
    split.rotation.y = ((i + 0.5) / 9) * TAU;
    top.add(split);
  }
  for (let i = 0; i < 16; i += 1) {
    const speck = line(front, [[-0.4, -2 - ((i * 7) % 10)], [0.4, -2.3 - ((i * 7) % 10)]], 0.34, toon(coat.marks), -0.1);
    speck.rotation.y = 0.95 + (i / 15) * (TAU - 1.9);
    top.add(speck);
  }
  const end = hasHat ? vec(lerp(0.2, 12, smooth(wilt * 1.25)), lerp(20.4, 15.4, wilt) + Math.sin(wilt * Math.PI) * 3, wilt * 2) : vec(lerp(0.1, 9.6, wilt), lerp(17.8, 13.6, wilt), wilt * 2.4);
  const stem = hasHat
    ? curve([0, 12, 0], [0.1, 17.2, 0], [lerp(0.3, 5.4, wilt), lerp(18.8, 20.6, wilt), wilt * 0.8], [end.x, end.y + 0.6 * (1 - wilt), end.z])
    : curve([0, 12, 0], [lerp(0.5, 3.4, wilt), lerp(15, 17, wilt), wilt * 0.8], [end.x, end.y + 0.6 * (1 - wilt), end.z]);
  const shoot = group(tapered(stem, (v) => 1.35 - v * 0.35, toon(shade(coat.green, 1.12))));
  const seedLeaf = (length: number, half: number, bend: number, turn: number) => leaf({
    length, cup: 0.32, twist: () => turn, arch: (v) => bend * v, width: (v) => half * Math.sin(Math.PI * clamp(0.04 + v * 0.96) ** 0.85) ** 0.62 + 0.25,
    paint: (u, v) => (Math.abs(u) < 0.1 && v < 0.86 ? shade(coat.green, 1.4) : coat.green), columns: 20,
  });
  const fall = clamp((since - 0.9) / 1.3);
  const LOOSE = 1;
  [[1.0, 0.72, 11.4, 4.3, 0.6, 0.85, 0], [-2.1, 0.75, 10, 3.9, 0.65, -0.85, 0.2], [0.1, 0.3, 4.4, 1.4, 0.5, 0, 0.4], [3.1, 0.25, 5, 1.6, 0.4, 0, 0.5]].forEach(([around, out, length, half, bend, turn, phase], i) => {
    const at = end.clone();
    let hang = lerp(out + sway(t, phase) * 0.15, 2.5, hasHat ? wilt ** 3 : wilt);
    if (i === LOOSE && fall > 0) {
      at.lerp(vec(18, SEATED_GROUND + 0.6, 11), fall).add(vec(Math.sin(fall * 11) * 4 * (1 - fall), 0, 0));
      hang = lerp(hang, 1.45, fall) + Math.cos(fall * 11) * 0.5 * (1 - fall);
    }
    const isTurned = hasHat && i === LOOSE;
    shoot.add(planted(seedLeaf(length, half, i === LOOSE ? bend * (1 - fall) : bend, turn), at, isTurned ? lerp(around, -4.4, smooth(wilt * 1.6)) : around, hang));
  });
  shoot.rotation.z = sway(t) * 0.035;
  top.add(shoot);
  return standing(top, feet(toon(coat.seed)), limbs(coat.seed, [11, -7, 3.5]));
});

const CAP_PROFILE: ReadonlyArray<readonly [number, number]> = [[0, 23.6], [6.2, 22.6], [12.2, 18.6], [16.4, 12.6], [17.2, 8.4], [15.6, 6.6], [12, 6.8], [8, 7]];
export const mushroom = inCoats([
  { stem: '#f1e4cd', cap: '#d2413a', warts: '#fff6ea' },
  { stem: '#eadbc4', cap: '#a87446', warts: '#d9b48a' },
  { stem: '#efe6da', cap: '#8b6bb8', warts: '#e6dbf5' },
], (coat, now) => {
  const { t, mood: { wilt = 0 }, hasHat } = now;
  const stem = turned([[0, 9], [8.8, 9], [9.6, 4], [11, -3], [13.2, -8.6], [11, -12.4], [0, -13.6]], toon(coat.stem));
  const top = group(stem.made, eyes(stem.surface, [-5, 5], -2, now, 1.95), cheeks(stem.surface, 8.6, -5.2), wMouth(stem.surface, -6, now.mood));
  const rim = shade(coat.stem, 0.84);
  for (const [y, size] of [[-9, 0.5], [-10.8, 0.45]]) for (let i = 0; i < 13; i += 1) {
    const scale = line(stem.surface, [[-1.5, y + 0.3], [0, y - 0.3], [1.5, y + 0.3]], size, toon(rim), -0.15);
    scale.rotation.y = ((i + (y < -10 ? 0.5 : 0)) / 13) * TAU;
    top.add(scale);
  }
  const lightStem = shade(coat.stem, 1.03);
  const skirt = painted({
    runsDown: true, columns: 72, rows: 8, paint: (_, v) => (v > 0.82 ? rim : lightStem),
    at: (u, v) => {
      const around = u * Math.PI;
      const r = 9 + v * 3.6 + Math.sin(around * 9) * v * 0.5;
      return vec(Math.sin(around) * r, 6.4 - v ** 1.4 * 4 + Math.sin(around * 7) * v * 0.45, Math.cos(around) * r);
    },
  });
  const profile = new THREE.CatmullRomCurve3(CAP_PROFILE.map(([r, y]) => vec(r, y, 0)));
  const hoodAt = (around: number, v: number) => {
    const { x: open, y } = profile.getPoint(v);
    const sag = wilt * (open / 17) ** 3 * (1 + 0.3 * Math.sin(around * 3 + 1));
    const r = open * (1 - 0.13 * sag);
    return vec(Math.sin(around) * r, y - 1.8 * sag, Math.cos(around) * r);
  };
  const edge = mixed(coat.cap, '#ffb060', 0.34);
  const under = shade(coat.stem, 0.82);
  const hood = group(painted({ runsDown: true, columns: 90, rows: 48, at: (u, v) => hoodAt(u * Math.PI, v), paint: (_, v) => (v > 0.72 ? under : new THREE.Color(coat.cap).lerp(edge, clamp((v - 0.3) / 0.38) ** 2)) }));
  for (let i = 0; i < 34; i += 1) {
    const v = 0.05 + 0.54 * Math.sqrt((i + 0.4) / 34);
    const around = i * GOLDEN_ANGLE + 0.4;
    const at = hoodAt(around, v);
    if (hasHat && at.y > 18.6) continue;
    const normal = hoodAt(around + 0.01, v).sub(at).cross(hoodAt(around, v + 0.01).sub(at)).normalize();
    if (normal.dot(vec(at.x, 8, at.z)) < 0) normal.negate();
    const size = (1.75 - v * 1.35) * (0.8 + ((i * 37) % 10) / 22);
    const wart = mesh(new THREE.DodecahedronGeometry(1, 1), toon(coat.warts), NO_CAST);
    wart.scale.set(size * (1 + ((i * 13) % 5) / 12), size * 0.95, size * 0.55);
    wart.position.copy(at).addScaledVector(normal, size * 0.12);
    wart.quaternion.setFromUnitVectors(vec(0, 0, 1), normal);
    hood.add(wart);
  }
  hood.rotation.set(sway(t, 0.25) * 0.015 - wilt * 0.1, 0, -0.05 + sway(t) * 0.025 - wilt * 0.11);
  hood.position.y = -0.4 * wilt;
  top.add(skirt, hood);
  return standing(top, feet(toon(coat.stem)), { ...limbs(coat.stem, [12, -7, 4]), glance: 0.75 });
});

const RIBS = 13;
export const cactus = inCoats([
  { skin: '#5f9e57', bloom: '#f08fb0', dark: '#3f7a3c' },
  { skin: '#7fa59a', bloom: '#ffd86a', dark: '#557d72' },
  { skin: '#8fb04a', bloom: '#ff7a5a', dark: '#6a8a2c' },
], (coat, now) => {
  const { t, hasHat } = now;
  const barrel = turned([[0, 14.4], [4, 14], [9.2, 11.2], [12.6, 5.2], [13.2, -1.4], [12.2, -7.4], [8.8, -12], [0, -13.6]], toon(coat.skin));
  const heightAt = (v: number) => 14.4 - v * 28;
  const faceAt = (around: number, y: number) => clamp(1.35 - Math.abs(around) / 0.62) * clamp(1.6 - Math.abs(y - 0.4) / 6.5);
  const onRib = (around: number) => Math.abs(Math.cos((around * RIBS) / 2));
  const radius = (around: number, y: number) => barrel.radius(y) * (1 - 0.13 * (1 - onRib(around)) ** 1.2 * (1 - clamp(faceAt(around, y))));
  const deep = mixed(coat.skin, coat.dark, 0.75);
  const top = group(painted({
    runsDown: true, columns: 26 * RIBS, rows: 56,
    at: (u, v) => {
      const [around, y] = [u * Math.PI, heightAt(v)];
      const r = radius(around, y);
      return vec(Math.sin(around) * r, y, Math.cos(around) * r);
    },
    paint: (u, v) => (onRib(u * Math.PI) < 0.24 && faceAt(u * Math.PI, heightAt(v)) < 0.45 ? deep : coat.skin),
  }));
  top.add(eyes(barrel.surface, [-5, 5], 1.8, now, 2.2), cheeks(barrel.surface, 9, -2.4), wMouth(barrel.surface, -3.6, now.mood));
  const spine = toon('#f6ecd2');
  for (let rib = 0; rib < RIBS; rib += 1) {
    const around = (rib / RIBS) * TAU;
    const turn = around > Math.PI ? around - TAU : around;
    for (const y of [11.6, 8, 3.8, -0.8, -5.2, -9.2]) {
      if (faceAt(turn, y) > 0.05 || (hasHat && y > 10)) continue;
      const cushion = group(ball([0.75, 0.75, 0.5], spine, undefined, NO_CAST));
      for (const [up, side, long] of [[0.1, 0, 2.6], [0.9, 0.5, 1.9], [0.9, -0.5, 1.9], [-0.7, 0.75, 1.8], [-0.7, -0.75, 1.8]]) {
        const needle = mesh(new THREE.CylinderGeometry(0.05, 0.2, long, 6), spine, NO_CAST);
        const along = vec(side, up, 0.9).normalize();
        needle.position.copy(along).multiplyScalar(long / 2);
        needle.quaternion.setFromUnitVectors(vec(0, 1, 0), along);
        cushion.add(needle);
      }
      cushion.rotation.x = -clamp((y - 1) / 14, -0.7, 0.8);
      cushion.position.set(0, y, radius(turn, y));
      const spun = group(cushion);
      spun.rotation.y = turn;
      top.add(spun);
    }
  }
  const flower = (size: number, openness: number) => {
    const made = group(ball([1.5, 1.1, 1.5], toon('#ffe38a'), vec(0, 1.2, 0)));
    const rings = [{ count: 11, out: 1.15, long: 5.6, color: shade(coat.bloom, 1) }, { count: 9, out: 0.72, long: 4.6, color: shade(coat.bloom, 1.12) }];
    for (const { count, out, long, color } of rings) for (let i = 0; i < count; i += 1) {
      const petal = leaf({ length: long, cup: 0.4, rows: 12, columns: 8, arch: (v) => 0.35 * v, width: (v) => 1.15 * Math.sin(Math.PI * clamp(0.12 + v * 0.88)) ** 0.7, paint: (u) => (Math.abs(u) < 0.2 ? shade(color, 0.86) : color) });
      made.add(planted(petal, vec(0, 0, 0), (i / count) * TAU + out, out * openness));
    }
    made.scale.setScalar(size);
    return made;
  };
  const open = 1 + sway(t) * 0.05;
  if (!hasHat) top.add(planted(flower(1.05, open), vec(-0.6, 13.6, 0.8), 0.6, 0.12), planted(flower(0.62, open * 0.8), vec(5.6, 12.2, 1.6), 1.2, 0.55), planted(flower(0.55, 0.45), vec(-5.2, 12.2, -2.4), -2, 0.5));
  return standing(top, feet(toon(coat.dark), 5), limbs(coat.skin, [11.2, -6, 3]));
});

const SPLITS = [0.24, 0.47, 0.69];
const splitLeaf = (green: string, vein: string, length: number, arch: (v: number) => number) => leaf({
  length, arch, cup: -0.16, columns: 44, rows: 100,
  slant: (v) => Math.min(-0.3 + 0.5 * clamp(v / 0.45), (1 - v) * 0.6),
  width: (v) => length * 0.66 * Math.sqrt(clamp(1 - ((v - 0.26) / 0.75) ** 2)) * (0.9 + 0.1 * clamp(v / 0.12)),
  skip: (u, v) => {
    const out = Math.abs(u);
    const isSplit = SPLITS.some((at) => Math.abs(v - at) < 0.012 + 0.036 * clamp((out - 0.4) / 0.6) && out > 0.4);
    return isSplit || SPLITS.slice(0, 2).some((at) => ((out - 0.27) / 0.1) ** 2 + ((v - at - 0.115) / 0.03) ** 2 < 1);
  },
  paint: (u, v) => (Math.abs(u) < 0.05 && v < 0.95 ? vein : green),
});

type Stalk = { around: number; facing: number; reach: number; high: number; length: number; hang: number };
const STALKS: ReadonlyArray<{ up: Stalk; limp: Stalk; phase: number; droopsAfter: number }> = [
  { up: { around: 2.9, facing: 2.6, reach: 3.4, high: 13, length: 13, hang: 0 }, limp: { around: 2.9, facing: 2.6, reach: 6, high: 10, length: 13, hang: 0.85 }, phase: 0, droopsAfter: 0.35 },
  { up: { around: 1.75, facing: 0.45, reach: 7.6, high: 16.6, length: 11.8, hang: 2.05 }, limp: { around: 1.3, facing: 0.55, reach: 14.8, high: 7.6, length: 10, hang: 2.75 }, phase: 0.2, droopsAfter: 0 },
  { up: { around: -1.75, facing: -1, reach: 7.6, high: 17.4, length: 11.8, hang: 2.05 }, limp: { around: -1.35, facing: -0.6, reach: 14.8, high: 7.8, length: 10, hang: 2.75 }, phase: 0.45, droopsAfter: 0.18 },
];
export const monstera = inCoats([
  { pot: '#c96f48', green: '#3f8f4a', veins: '#82c98a', rim: '#ad5733' },
  { pot: '#ecebe6', green: '#4f9d55', veins: '#a6dca9', rim: '#d4d1c8' },
  { pot: '#4f7fb2', green: '#2f7a3e', veins: '#6fb47a', rim: '#3c6a9a' },
], (coat, now) => {
  const { t, mood: { wilt = 0, since = 0 }, hasHat } = now;
  const vessel = pot({ profile: [[0, 2.6], [11.4, 2.6], [10.6, -4], [9.4, -11.4], [7.6, -13.4], [0, -13.5]], coat: coat.pot, rimColor: coat.rim, rim: [13, 3.4, 4.8] });
  const top = group(vessel.made, potFace(vessel.surface, now, { eyesAt: [4.6, -3.7, 2.1], cheeksAt: [8, -6.8], mouthAt: -8.4 }));
  const stalk = toon(shade(coat.green, 1.15));
  for (const { up: free, limp, phase, droopsAfter } of STALKS) {
    const up = hasHat ? { ...free, high: free.high - 1.4, hang: Math.max(free.hang, 1.1) } : free;
    const gone = wilt && smooth((since - 0.2 - droopsAfter) / 0.95);
    const between = (key: keyof Stalk) => lerp(up[key], limp[key], gone);
    const [around, facing, reach, high, length, hang] = [between('around'), between('facing'), between('reach'), between('high'), between('length'), between('hang')];
    const move = sway(t, phase) * 0.13;
    const stem = tapered(curve([0, 5, 0.6], [0, (5 + high) / 2 + 1 + gone * 3.4, reach * (0.3 + gone * 0.12)], [0, high, reach]), (v) => 0.85 - v * 0.3, stalk);
    const blade = splitLeaf(coat.green, coat.veins, length, (v) => hang + v * 0.5 + move);
    blade.position.set(0, high, reach);
    blade.rotation.y = facing - around;
    const made = group(stem, blade);
    made.rotation.y = around;
    made.rotation.z = move * 0.3;
    top.add(made);
  }
  return standing(top, feet(toon(coat.rim)), { ...limbs(coat.pot, [9.2, -8.8, 3]), reach: -1.2, glance: 0.8 });
});

const SWORDS = [[2.6, 0.8, 21, 0.03, 0.7], [-1.9, 3.2, 18.6, 0.12, -0.8], [1.5, 4, 17.2, 0.16, 0.9], [0.5, 4.2, 14.8, 0.1, -0.6], [-0.7, 5.2, 12, 0.22, 0.7], [3.6, 5, 15.6, 0.16, -0.9], [-2.9, 6.4, 12.6, 0.26, 0.5], [0.9, 7, 8.6, 0.3, -0.5]];
export const snakePlant = inCoats([
  { pot: '#ebe4d4', green: '#3e7a40', edge: '#d8ca4c', rim: '#d2c8b2', bands: '#2c5c30' },
  { pot: '#4c5056', green: '#4a8a4c', edge: '#e3da7a', rim: '#3a3d42', bands: '#2f6332' },
  { pot: '#c96f48', green: '#6e8f7b', edge: '#d8e6da', rim: '#ad5733', bands: '#4f6e5c' },
], (coat, now) => {
  const { t, mood: { wilt = 0, since = 0 }, hasHat } = now;
  const vessel = turned([[0, 4.4], [11.2, 4.4], [11.4, 3.6], [11.3, -8], [10, -12.6], [7, -13.6], [0, -13.7]], toon(coat.pot));
  const soil = mesh(new THREE.CylinderGeometry(10, 10, 0.6, 40), toon('#5b4030'));
  soil.position.y = 4.3;
  const ring = mesh(new THREE.TorusGeometry(11.35, 0.55, 12, 60), toon(coat.rim));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.4;
  const top = group(vessel.made, soil, ring, potFace(vessel.surface, now, { eyesAt: [4.6, -3.2, 2.1], cheeksAt: [8, -6.2], mouthAt: -7.9 }));
  SWORDS.forEach(([around, out, grown, tilt, turn], i) => {
    const length = hasHat ? Math.min(grown, 10.6) : grown;
    const fold = wilt && smooth((since - 0.2 - ((i * 3) % 8) * 0.09) / 0.6);
    const snapsAt = 0.34 + ((i * 5) % 8) * 0.03;
    const blade = leaf({
      length, cup: 0.42, columns: 26, rows: 64,
      arch: (v) => tilt * (1 - v * 0.5) + sway(t, i * 0.13) * 0.09 * v + fold * (0.25 + 2.35 * smooth((v - snapsAt) / 0.16)),
      twist: (v) => turn * v * (1 - 0.7 * fold),
      width: (v) => 3.4 * (0.62 + 0.38 * Math.sin(Math.PI * clamp(v * 1.25))) * clamp((1 - v) / 0.42) ** 0.62 + 0.04,
      paint: (u, v) => {
        if (Math.abs(u) > 0.72) return coat.edge;
        return Math.sin(v * length * 2.3 + 1.5 * Math.sin(u * 5 + i) + 0.7 * Math.sin(u * 11)) > 0.42 ? coat.bands : coat.green;
      },
    });
    top.add(planted(blade, vec(Math.sin(around) * out, 3.6, Math.cos(around) * out), around + (i % 2 ? 0.4 : -0.3)));
  });
  return standing(top, feet(toon(coat.rim)), { ...limbs(coat.pot, [9.8, -8.8, 3]), reach: -1, glance: 0.8 });
});

const ROSETTE = 1.36;
const PETALS = 30;
const FALLING_PETALS = 21;
const FALLING_FROM_UNDER_A_HAT = 12;
const DEGREES_CLEAR_OF_HANDS_AND_HAT = [-30, 200, 18, 262, 150, 225, -12, 175, 248, 34, 212, 163, 187, 0, 237, 142, 255, 195, -40, 218, 170];
export const succulent = inCoats([
  { pot: '#d49a45', outer: '#86b9a8', inner: '#acd5c6', rim: '#b47f2e', tips: '#e08aa0' },
  { pot: '#c96f48', outer: '#a993c8', inner: '#c9b8e2', rim: '#ad5733', tips: '#7e5ea8' },
  { pot: '#4c5056', outer: '#6aa866', inner: '#94c98d', rim: '#3a3d42', tips: '#d9624a' },
], (coat, now) => {
  const { t, mood: { wilt = 0, since = 0 }, hasHat } = now;
  const vessel = pot({ profile: [[0, 1.6], [11.2, 1.6], [12.4, -2.4], [11.8, -7.4], [8.6, -12.2], [0, -13.4]], coat: coat.pot, rimColor: coat.rim, rim: [12.4, 1.8, 3] });
  const top = group(vessel.made, potFace(vessel.surface, now, { eyesAt: [4.8, -4.4, 2.05], cheeksAt: [8.6, -7.2], mouthAt: -9 }));
  const rosette = group();
  for (let i = 0; i < PETALS; i += 1) {
    const s = i / (PETALS - 1);
    const color = mixed(coat.outer, coat.inner, clamp(s * 1.3));
    const petal = leaf({
      length: 12.2 - s * 7.4, cup: 0.36, plump: 0.95 - s * 0.35, columns: 26, rows: 26,
      arch: (v) => -0.62 * v,
      width: (v) => (3.7 - s * 1.5) * (0.42 + 0.58 * Math.sin(Math.PI * 0.5 * clamp(v / 0.66))) * (v < 0.66 ? 1 : Math.sqrt(clamp(1 - ((v - 0.66) / 0.34) ** 2))) + 0.05,
      paint: (u, v) => (v > 0.95 || (v > 0.7 && Math.abs(u) > 0.93) ? coat.tips : color),
    });
    const isLoose = i < (hasHat ? FALLING_FROM_UNDER_A_HAT : FALLING_PETALS);
    const fall = wilt && isLoose ? clamp((since - 0.55 - ((i * 8) % FALLING_PETALS) * 0.07) / 0.6) : 0;
    const over = smooth(fall / 0.55);
    const down = clamp((fall - 0.5) / 0.5) ** 2;
    const grows = i * GOLDEN_ANGLE;
    const lands = DEGREES_CLEAR_OF_HANDS_AND_HAT[i % DEGREES_CLEAR_OF_HANDS_AND_HAT.length] * (Math.PI / 180);
    const around = grows + Math.atan2(Math.sin(lands - grows), Math.cos(lands - grows)) * over;
    const far = over * (10.6 + ((i * 5) % 3) * 0.5);
    const at = vec(Math.sin(around) * far, lerp(lerp(3 + s * 1.8, 5, over), (SEATED_GROUND + 1.4) / ROSETTE + (i % 3) * 0.35, down), Math.cos(around) * far);
    petal.scale.setScalar(1 - 0.38 * over);
    rosette.add(planted(petal, at, around, lerp(1.5 - s * 1.36 + sway(t) * 0.045 + (isLoose ? 0 : wilt * 0.35), 1.75, isLoose ? Math.max(over * 0.3, down) : 0)));
  }
  rosette.scale.setScalar(ROSETTE);
  rosette.position.y = -1;
  top.add(rosette);
  return standing(top, feet(toon(coat.rim), 5), { ...limbs(coat.pot, [10.6, -8.6, 3]), reach: -1, glance: 0.8 });
});

const CUSHIONS: ReadonlyArray<readonly [number, number, number, number]> = [[-10, 11, 1.2, 6.2], [9.6, 14, 0.8, 5.8], [-2, 14.4, -6, 5.6], [-4, 17.4, 0.6, 5.2], [1.6, 20.6, -0.6, 5.8]];
const FALLEN_LEAVES = 26;
export const bonsai = inCoats([
  { pot: '#3d5f8a', leaves: '#4f8f45', lit: '#7cba69', rim: '#2f4b70', bark: '#6b4a32' },
  { pot: '#8a5a3e', leaves: '#f2a9c0', lit: '#fbd3e0', rim: '#6f4630', bark: '#5a3e2a' },
  { pot: '#e7dfcf', leaves: '#d2553a', lit: '#f08a5a', rim: '#cfc4ae', bark: '#5e4330' },
], (coat, now) => {
  const { t, mood: { wilt = 0, since = 0 } } = now;
  const vessel = pot({ profile: [[0, -1.6], [14.6, -1.6], [14, -6], [12.8, -11.6], [10.6, -13.2], [0, -13.3]], coat: coat.pot, rimColor: coat.rim, rim: [16, -0.6, 3.6], deep: 0.76 });
  const top = group(vessel.made, potFace(vessel.surface, now, { eyesAt: [5.4, -5.4, 1.95], cheeksAt: [10, -7.2], mouthAt: -9.4 }));
  const wood = toon(coat.bark);
  const moss = toon(shade(coat.leaves, 0.9));
  for (const [x, z, r] of [[-8.6, 1.6, 4], [7.6, -1.6, 4.6], [3.4, 4.4, 3]]) top.add(ball([r, r * 0.36, r * 0.8], moss, vec(x, 0.7, z), NO_CAST));
  const tree = group(tapered(curve([1.2, 0, 0], [-0.6, 3.6, 0.4], [-2.6, 7, 0.4], [-0.6, 10.6, 0], [1.6, 13.6, -0.4], [0.6, 17.4, -0.6]), (v) => 3.3 * (1 - v) ** 0.8 + 0.7, wood));
  for (const [around, long] of [[0.5, 6], [1.7, 6.6], [2.9, 5], [4.1, 5.6], [5.4, 7]]) {
    const [x, z] = [Math.sin(around), Math.cos(around)];
    tree.add(tapered(curve([1 + x * 0.6, 3.4, z * 0.6], [1 + x * long * 0.45, 1.5, z * long * 0.4], [1 + x * long, 0.3, z * long * 0.72]), (v) => 1.7 * (1 - v) + 0.35, wood));
  }
  tree.add(
    tapered(curve([-2.4, 7.2, 0.4], [-6, 8.8, 1], [-9.6, 9.8, 1.2]), (v) => 1.4 * (1 - v * 0.6), wood),
    tapered(curve([-0.4, 10.8, 0], [4.4, 11.2, 0.6], [9, 12.6, 0.6]), (v) => 1.3 * (1 - v * 0.6), wood),
    tapered(curve([0, 10.4, 0], [-1, 11.6, -3], [-1.6, 13, -6]), (v) => 1.1 * (1 - v * 0.6), wood),
  );
  const [low, high] = [toon(coat.leaves), toon(coat.lit)];
  const bare = wilt && smooth((since - 0.15) / 2.2);
  CUSHIONS.forEach(([x, y, z, r], i) => {
    const cushion = foliage([x, y, z, r * (1 - 0.56 * bare)], low, high, i * 1.7);
    cushion.position.y = sway(t, i * 0.17) * 0.4 - bare * 1.2;
    tree.add(cushion);
  });
  if (wilt) for (let i = 0; i < FALLEN_LEAVES; i += 1) {
    const fall = clamp((since - 0.15 - i * 0.06) / 1.1);
    if (!fall) continue;
    const [x, y, z] = CUSHIONS[i % CUSHIONS.length];
    const around = i * GOLDEN_ANGLE;
    const at = vec(x + Math.sin(around) * 3, y, z + 3).lerp(vec(Math.sin(around) * (18.5 + (i % 3) * 2), SEATED_GROUND + 0.4, 7 + Math.cos(around) * 6), fall).add(vec(Math.sin(fall * 9 + i) * 3 * (1 - fall), 0, 0));
    const fallen = ball([1.5, 0.5, 1], i % 2 ? low : high, at, NO_CAST);
    fallen.rotation.set(Math.sin(fall * 8 + i) * (1 - fall), around, Math.cos(fall * 7 + i) * (1 - fall));
    top.add(fallen);
  }
  tree.rotation.z = sway(t) * 0.025 - wilt * 0.2;
  top.add(tree);
  return standing(top, feet(toon(coat.rim), 7), { ...limbs(coat.pot, [12, -9.4, 1.5]), reach: -1, glance: 0.85 });
});
