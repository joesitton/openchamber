import * as THREE from 'three';
import { SHEET_CROWN } from './cloth';
import { cheeks, eyes, wMouth, type SheetPoint } from './face';
import { banded, painted } from './grid';
import { feet, inCoats, limbs, standing } from './look';
import { clamp, sway, TAU } from './motion';
import { ball, flat, group, mixed, NO_CAST, shade, toon, vec, type Color, type Part, type Triple } from './parts';
import { blobs, line, spot, turned, type Blob, type Surface } from './surfaces';

const SHEET_TOP = 19;
const SHEET_LENGTH = 33.5;
export const ghost = inCoats([{ sheet: '#d9d6ee' }, { sheet: '#c3e3dc' }, { sheet: '#f0d3c6' }], (coat, now) => {
  const { t, mood } = now;
  const plain = turned([[0, 19], [5.8, 18], [10.8, 13.8], [13, 7], [13.4, 0], [14, -7], [15.6, -14.5]], toon(coat.sheet));
  const hanging: SheetPoint = (u, v) => {
    const around = u * Math.PI;
    const y = SHEET_TOP - v * SHEET_LENGTH;
    const loose = clamp((2 - y) / 16) ** 1.3;
    const ripple = Math.cos(around * 7 + Math.sin(t * TAU + around) * 0.7);
    const r = plain.radius(y) * (1 + loose * 0.1 * ripple) + loose * sway(t, u * 1.5) * 0.7;
    return vec(Math.sin(around) * r + loose * sway(t, -0.2) * 1.3, y + loose * (ripple * -1.5 + Math.cos(around * 3 + t * TAU) * 0.8), Math.cos(around) * r - loose * 1.6);
  };
  const deep = shade(coat.sheet, 0.86);
  const fallen = mood.fallenSheet?.(hanging);
  const drawn = fallen ?? hanging;
  const onFallen = (cloth: SheetPoint): Surface => (x, y, lift = 0) => {
    const [u, v] = [Math.asin(clamp(x / plain.radius(y), -1, 1)) / Math.PI, (SHEET_TOP - y) / SHEET_LENGTH];
    const [du, dv] = [cloth(u + 0.02, v).sub(cloth(u - 0.02, v)), cloth(u, v + 0.03).sub(cloth(u, v - 0.03))];
    const normal = dv.cross(du).normalize();
    return { at: cloth(u, v).addScaledVector(normal, lift), normal };
  };
  const surface = fallen ? onFallen(fallen) : plain.surface;
  const sheet = painted({ runsDown: true, columns: 168, rows: 90, at: (u, v) => drawn(u, v ** SHEET_CROWN), paint: (_, v) => (v ** SHEET_CROWN > 0.965 ? deep : coat.sheet) });
  return standing(group(sheet, eyes(surface, [-5.2, 5.2], 5, now), cheeks(surface, 9.4, 0.6), wMouth(surface, -0.8, mood)), null, { ...limbs(coat.sheet, [12.6, -4, 4]), floats: true, reach: 1 });
});

const tongue = (points: Triple[], width: number, tip: Color, base: Color): Part => {
  const path = new THREE.CatmullRomCurve3(points.map((point) => vec(...point)));
  return painted({
    columns: 40, rows: 30,
    at: (u, v) => {
      const along = banded(v, [0, 0.5 + 0.09 * Math.cos(u * Math.PI * 3), 1], [0, 0.5, 1]);
      const r = width * (along < 0.35 ? 1 : Math.cos((((along - 0.35) / 0.65) * Math.PI) / 2) ** 0.85) + 0.02;
      return path.getPoint(along).add(vec(Math.sin(u * Math.PI) * r, 0, Math.cos(u * Math.PI) * r));
    },
    paint: (_, v) => (v > 0.5 ? tip : base),
  });
};
export const wisp = inCoats([{ flame: '#ee7a2e', heart: '#ffcf5a' }, { flame: '#4a92ea', heart: '#b5e0ff' }, { flame: '#a567e0', heart: '#e8c6ff' }], (coat, now) => {
  const { t, mood, hasHat } = now;
  const middle = mixed(coat.flame, coat.heart, 0.5);
  const profile = turned([[0, 25], [1.8, 20], [5, 14.5], [9.4, 8.4], [13, 1.6], [14, -5], [11.6, -11], [6.4, -14], [0, -14.6]], toon(coat.flame));
  const bend = (y: number) => clamp((y - 5) / 20) ** 1.5;
  const licks = (around: number, times: number, phase: number) => 0.5 + 0.5 * Math.cos(around * times + phase + sway(t, phase / 7) * 0.5);
  const insideHat = (y: number) => (hasHat ? 8.2 + 4 * clamp((8.8 - y) / 2.6) : Infinity);
  const at: SheetPoint = (u, v) => {
    const around = u * Math.PI;
    const upper = 8.4 + licks(around, 5, 0.6) ** 1.4 * 5.4 + sway(t) * 0.7;
    const lower = 3.4 + licks(around, 4, 0) ** 1.4 * 3.6 + sway(t, 0.2) * 0.4;
    const y = banded(v, [25, upper, lower, -14.6], [0, 0.35, 0.55, 1]);
    const lick = clamp((y - 4) / 9) * clamp((22 - y) / 8);
    const free = profile.radius(y) * (1 + lick * 0.13 * Math.sin(around * 4 + y * 0.5 - t * TAU));
    const r = y > 6.2 ? Math.min(free, insideHat(y)) : free;
    return vec(Math.sin(around) * r + bend(y) * (3.2 + sway(t, 0.1) * 3), y + bend(y) * sway(t, 0.3, 2) * 0.8, Math.cos(around) * r + bend(y) * sway(t, 0.4) * 2);
  };
  const body = painted({ runsDown: true, columns: 140, rows: 100, at, paint: (_, v) => (v < 0.35 ? coat.flame : v < 0.55 ? middle : coat.heart) });
  const made = group(body);
  if (!mood.isFaceless) made.add(eyes(profile.surface, [-5, 5], -0.6, now, 2.2), cheeks(profile.surface, 8.8, -4.8), wMouth(profile.surface, -6, mood));
  for (const [around, top, width, phase] of [[-1.6, 17, 4.6, 0], [1.75, 11.4, 4, 0.35], [2.9, 15.4, 4.4, 0.6], [-2.5, 9.6, 3.8, 0.8]]) {
    const height = (hasHat ? Math.min(top, 5) : top) + sway(t, phase, 2) * 1.2;
    const [x, z] = [Math.sin(around), Math.cos(around)];
    const place = (share: number, reach: number, aside = 0): Triple => [x * reach + z * aside, -1 + (height + 1) * share, z * reach - x * aside];
    made.add(tongue([place(0, 8.4), place(0.35, 9.4), place(0.7, 10, sway(t, phase - 0.12) * 0.9), place(1, 12.4, sway(t, phase - 0.25) * 1.8)], width, coat.flame, middle));
  }
  return standing(made, null, { ...limbs(coat.flame, [12, -6.4, 3]), floats: true, reach: 0.4 });
});

export const DROPLET_COATS = [{ water: '#5aa9e6', shine: '#cfeaff', deep: '#2f7fc0' }, { water: '#4fc6b9', shine: '#c9f4ee', deep: '#2a958a' }, { water: '#8a9ef0', shine: '#dde3ff', deep: '#5a6fc8' }] as const;
type DropletCoat = { water: string; shine: string; deep: string };
export const droplet = inCoats<DropletCoat>(DROPLET_COATS, (coat, now) => {
  const { t, mood } = now;
  const { wilt = 0 } = mood;
  const profile = turned([[0, 23], [1.1, 19.4], [3.6, 14.6], [8, 8.8], [12.2, 2.6], [14.2, -3.6], [12.8, -9.4], [7.8, -13], [0, -14.2]], toon(coat.water));
  const tip = (y: number) => clamp((y - 7) / 16) ** 1.6;
  const wobble = (around: number, y: number) => 1 + 0.014 * Math.sin(t * TAU * 2 - y * 0.35) + 0.01 * Math.cos(around * 2) * sway(t, 0.2);
  const at: SheetPoint = (u, v) => {
    const around = u * Math.PI;
    const y = banded(v, [23, 14.4 + Math.cos(around - 0.6) * 1.6, -11.6 + 3.2 * (1 - wilt) * Math.max(0, Math.cos(around - 0.75)) ** 0.8, -14.2], [0, 0.25, 0.85, 1]);
    const r = profile.radius(y) * wobble(around, y);
    return vec(Math.sin(around) * r + tip(y) * (2.6 + sway(t, -0.1) * 1.6), y, Math.cos(around) * r);
  };
  const front: Surface = (x, y, lift = 0) => {
    const hit = profile.surface(x, y, lift);
    const by = wobble(Math.atan2(hit.at.x, hit.at.z), y);
    return { at: vec(hit.at.x * by, hit.at.y, hit.at.z * by), normal: hit.normal };
  };
  const glow = mixed(coat.water, coat.shine, 0.42);
  const rim = mixed(coat.water, coat.deep, 0.4);
  const body = painted({ runsDown: true, columns: 120, rows: 80, at, paint: (_, v) => (v < 0.25 ? rim : v < 0.85 ? coat.water : glow) });
  const made = group(body, eyes(front, [-5.2, 5.2], -1, now, 2.25), cheeks(front, 9.6, -5), wMouth(front, -6.2, mood));
  const white = flat(coat.shine);
  made.add(line(front, [[-9, 1.8], [-7.6, 5.4], [-5.2, 8.8]], 0.95, white, -0.25), spot(front, -10, -1.4, [1, 1, 0.4], white));
  if (wilt < 0.2) for (const [around, y, size, slide] of [[1.35, 3.6, 1.7, 1.8], [-1.75, -3.4, 2, 0], [2.6, 5, 1.9, 1.2]]) {
    const height = y - slide * (0.5 + 0.5 * sway(t, around / 5));
    const bead = group(ball([size, size * 1.15, size], toon(glow), vec(0, height, profile.radius(height) + size * 0.2)), ball([size * 0.34, size * 0.34, size * 0.2], white, vec(-size * 0.35, height + size * 0.45, profile.radius(height) + size * 1.02), NO_CAST));
    bead.rotation.y = around;
    made.add(bead);
  }
  return standing(made, feet(toon(shade(coat.water, 0.88))), { ...limbs(coat.water, [11.6, -7, 3.5]), reach: 0.4 });
});

const CLOUD_BASE = -9.6;
const heap = ({ at: [x, y, z] = [0, 0, 0], r: [rx, ry, rz] }: Blob, light: Color, dark: Color, swell: number): Part => painted({
  runsDown: true, columns: 56, rows: 40,
  at: (u, v) => {
    const around = u * Math.PI;
    const edge = Math.acos(clamp((-6.8 + Math.sin(around * 3 + x) * 0.5 - y) / ry, -1, 1));
    const down = banded(v, [0, edge, Math.PI], [0, 0.7, 1]);
    const high = y + Math.cos(down) * ry * swell;
    return vec(x + Math.sin(around) * Math.sin(down) * rx * swell, high < CLOUD_BASE ? CLOUD_BASE + (high - CLOUD_BASE) * 0.12 : high, z + Math.cos(around) * Math.sin(down) * rz * swell);
  },
  paint: (_, v) => (v > 0.7 ? dark : light),
});
const FRONT_HEAP: Blob = { at: [0, -1.6, 2.4], r: [12.4, 9.4, 9.2] };
const HEAPS: readonly Blob[] = [
  { at: [-4.6, 5.4, -1], r: [9.4, 8.8, 8.6] }, { at: [6.8, 3.6, -1.4], r: [7.6, 7.2, 7.4] },
  { at: [-12.4, -2.4, -0.4], r: [7.2, 6.8, 7] }, { at: [13, -3.4, -0.4], r: [6.6, 6.2, 6.6] }, { at: [-17.6, -5.8, 0], r: [3.8, 3.6, 4] },
  { at: [0, -2, -6], r: [12, 8, 6.8] }, { at: [-6, 2.6, -7], r: [6.4, 6, 5.6] }, { at: [7, 0.4, -7.4], r: [6, 5.6, 5.4] },
];
export const CLOUD_COATS = [{ light: '#eef1f6', base: '#c9d2de' }, { light: '#ddd6f2', base: '#b2a6dc' }, { light: '#ffdccd', base: '#e8ad97' }] as const;
type CloudCoat = { light: string; base: string };
export const cloud = inCoats<CloudCoat>(CLOUD_COATS, (coat, now) => {
  const front = blobs(FRONT_HEAP);
  const made = group(heap(FRONT_HEAP, coat.light, coat.base, 1), eyes(front, [-5, 5], 0.2, now, 2.2), cheeks(front, 8.4, -3.6), wMouth(front, -4.6, now.mood));
  HEAPS.forEach((one, i) => made.add(heap(one, coat.light, coat.base, 1 + sway(now.t, i * 0.37) * 0.035)));
  return standing(made, null, { ...limbs(coat.light, [13, -5, 3], { kind: 'loose' }), arm: toon(coat.light), floats: true, reach: 0.6 });
});
