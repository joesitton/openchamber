import { MathUtils } from 'three';
import type { SheetPoint } from './face';
import { vec } from './parts';

const COLUMNS = 60;
const ROWS = 30;
const STEP = 1 / 120;
const PASSES = 14;
const GRAVITY = 270;
const DRAG = 2.6;
const CROWN_DRAG = 0.975;
const THICKNESS = 1.15;
const STEPS_PER_FRAME = 4;
export const SHEET_CROWN = 1.7;

const AXES = [0, 1, 2] as const;
const { clamp, smoothstep } = MathUtils;
const index = (i: number, j: number) => j * COLUMNS + (((i % COLUMNS) + COLUMNS) % COLUMNS);
const shareDown = (j: number) => (j / (ROWS - 1)) ** SHEET_CROWN;

type Tie = { a: number; b: number; length: number; firm: number; pushes: number; needsAir: boolean };

const tieSheet = (at: Float64Array): Tie[] => {
  const ties: Tie[] = [];
  const tie = (a: number, b: number, firm: number, pushes: number, needsAir = false) => {
    if (a === b) return;
    const length = Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]);
    ties.push({ a, b, length, firm, pushes, needsAir });
  };
  for (let j = 0; j < ROWS; j += 1) for (let i = 0; i < COLUMNS; i += 1) {
    if (j) tie(index(i, j), index(i + 1, j), 0.9, 0.5);
    if (j + 1 < ROWS) {
      tie(index(i, j), index(i, j + 1), 0.9, 0.7);
      if (j) {
        tie(index(i, j), index(i + 1, j + 1), 0.35, 0.15);
        tie(index(i + 1, j), index(i, j + 1), 0.35, 0.15);
      }
    }
    if (j + 2 < ROWS) tie(index(i, j), index(i, j + 2), 0.5, 0.05);
    if (j > 3) tie(index(i, j), index(i + 2, j), 0.5, 0.05);
    if (j <= 9) {
      tie(index(i, j), index(i, j + 3), 0.5, 0.5, true);
      tie(index(i, j), index(i, j + 5), 0.5, 0.5, true);
    }
    if (j >= 1 && j <= 11 && i < COLUMNS / 2) tie(index(i, j), index(i + COLUMNS / 2, j), 0.5, 0.35, true);
    const isFace = (di: number, dj: number) => Math.abs(i + di - COLUMNS / 2) <= 9 && j + dj >= 13 && j + dj <= 23;
    for (const [di, dj] of [[2, 0], [0, 2], [4, 0], [0, 4], [6, 0], [0, 6], [4, 4], [-4, 4]]) {
      if (isFace(0, 0) && isFace(di, dj)) tie(index(i, j), index(i + di, j + dj), 0.5, 0.6);
    }
  }
  return ties;
};

const areNeighbours = (a: number, b: number) => {
  const [ja, jb] = [Math.floor(a / COLUMNS), Math.floor(b / COLUMNS)];
  const di = Math.abs((a % COLUMNS) - (b % COLUMNS));
  return Math.abs(ja - jb) <= 2 && (Math.min(di, COLUMNS - di) <= 2 || Math.min(ja, jb) < 6);
};

const keepApart = (at: Float64Array, count: number): void => {
  const cells = new Map<number, number[]>();
  const key = (x: number, y: number, z: number) => (x + 200) * 160000 + (y + 200) * 400 + z + 200;
  for (let a = 0; a < count; a += 1) {
    const [x, y, z] = AXES.map((k) => Math.floor(at[a * 3 + k] / THICKNESS));
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      for (const b of cells.get(key(x + dx, y + dy, z + dz)) ?? []) {
        if (areNeighbours(a, b)) continue;
        const [gx, gy, gz] = [at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]];
        const far = Math.hypot(gx, gy, gz);
        if (far >= THICKNESS || far < 1e-6) continue;
        const push = (THICKNESS - far) / far / 2;
        at[a * 3] += gx * push;
        at[a * 3 + 1] += gy * push;
        at[a * 3 + 2] += gz * push;
        at[b * 3] -= gx * push;
        at[b * 3 + 1] -= gy * push;
        at[b * 3 + 2] -= gz * push;
      }
    }
    const own = key(x, y, z);
    const cell = cells.get(own);
    if (cell) cell.push(a);
    else cells.set(own, [a]);
  }
};

const levelCrown = (at: Float64Array): void => {
  for (const k of AXES) {
    const [inner, outer] = [1, 2].map((j) => {
      let sum = 0;
      for (let i = 0; i < COLUMNS; i += 1) sum += at[index(i, j) * 3 + k];
      return sum / COLUMNS;
    });
    for (let i = 0; i < COLUMNS; i += 1) at[i * 3 + k] = inner + (inner - outer) * 0.3;
  }
};

type Mound = { rx: number; ry: number; rz: number; middle: number };
type Drop = { hanging: SheetPoint; floor: number; seconds: number; moundAt: (time: number) => Mound };

const simulate = ({ hanging, floor, seconds, moundAt }: Drop): Float32Array[] => {
  const count = COLUMNS * ROWS;
  const at = new Float64Array(count * 3);
  for (let j = 0; j < ROWS; j += 1) for (let i = 0; i < COLUMNS; i += 1) hanging((i / COLUMNS) * 2 - 1, shareDown(j)).toArray(at, index(i, j) * 3);
  const before = at.slice();
  const speed = new Float64Array(count * 3);
  const ties = tieSheet(at);
  for (let j = 0; j < ROWS; j += 1) for (let i = 0; i < COLUMNS; i += 1) {
    const a = index(i, j) * 3;
    const [high, low] = [1 - shareDown(j), smoothstep(shareDown(j), 0.6, 1)];
    const wide = Math.hypot(at[a], at[a + 2]) || 1;
    speed[a] = (at[a] / wide) * low * 36;
    speed[a + 2] = (at[a + 2] / wide) * low * 36 - high * 24;
  }

  const frames: Float32Array[] = [];
  const steps = Math.round(seconds / STEP);
  const touching = new Uint8Array(count);
  for (let step = 0; step <= steps; step += 1) {
    if (step % STEPS_PER_FRAME === 0) frames.push(Float32Array.from(at));
    const time = step * STEP;
    before.set(at);
    for (let a = 0; a < count; a += 1) {
      speed[a * 3 + 1] -= GRAVITY * STEP;
      for (const k of AXES) at[a * 3 + k] += speed[a * 3 + k] * STEP;
    }
    const mound = moundAt(time);
    const air = 1 - smoothstep(time, 0.5, 0.95);
    touching.fill(0);
    for (let pass = 0; pass < PASSES; pass += 1) {
      for (const { a, b, length, firm, pushes, needsAir } of ties) {
        if (needsAir && air < 0.01) continue;
        const [gx, gy, gz] = [at[b * 3] - at[a * 3], at[b * 3 + 1] - at[a * 3 + 1], at[b * 3 + 2] - at[a * 3 + 2]];
        const far = Math.hypot(gx, gy, gz) || 1e-6;
        const move = ((far - length) / far) * 0.5 * (far > length ? firm : pushes) * (needsAir ? air : 1);
        at[a * 3] += gx * move;
        at[a * 3 + 1] += gy * move;
        at[a * 3 + 2] += gz * move;
        at[b * 3] -= gx * move;
        at[b * 3 + 1] -= gy * move;
        at[b * 3 + 2] -= gz * move;
      }
      levelCrown(at);
      if (pass % 5 === 4) keepApart(at, count);
      for (let a = 0; a < count; a += 1) {
        const [x, y, z] = [at[a * 3], at[a * 3 + 1] - floor, at[a * 3 + 2] - mound.middle];
        const deep = Math.hypot(x / mound.rx, y / mound.ry, z / mound.rz);
        if (y > 0 && deep < 1 && deep > 0.01) {
          at[a * 3] = x / deep;
          at[a * 3 + 1] = floor + y / deep;
          at[a * 3 + 2] = mound.middle + z / deep;
          touching[a] = 1;
        }
        const rowsFromHem = ROWS - 1 - Math.floor(a / COLUMNS);
        const highest = floor + 0.5 + rowsFromHem * 0.7;
        if (time > 0.3 && rowsFromHem < 6 && at[a * 3 + 1] > highest) at[a * 3 + 1] += (highest - at[a * 3 + 1]) * 0.15;
        if (at[a * 3 + 1] < floor) {
          at[a * 3 + 1] = floor;
          touching[a] = 1;
        }
      }
    }
    const calm = Math.exp(-(DRAG + 14 * smoothstep(time, 0.7, 1.5)) * STEP);
    for (let a = 0; a < count; a += 1) for (const k of AXES) {
      speed[a * 3 + k] = ((at[a * 3 + k] - before[a * 3 + k]) / STEP) * calm * (touching[a] ? 0.55 : 1) * (k === 1 && a < COLUMNS * 12 ? CROWN_DRAG : 1);
    }
  }
  return frames;
};

const spline = ([a, b, c, d]: readonly number[], t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const AROUND = [-1, 0, 1, 2] as const;

export const dropSheet = (drop: Drop): ((s: number) => SheetPoint) => {
  const frames = simulate(drop);
  const { seconds } = drop;
  const settling = seconds * 0.6;
  return (s) => {
    const eased = s < settling ? s : settling + (seconds - settling) * (1 - Math.exp(-(s - settling) / (seconds - settling)));
    const when = clamp(eased / STEP / STEPS_PER_FRAME, 0, frames.length - 1);
    const [one, two, share] = [frames[Math.floor(when)], frames[Math.min(frames.length - 1, Math.floor(when) + 1)], when % 1];
    const now = one.map((value, i) => value + (two[i] - value) * share);
    return (u, v) => {
      const [x, y] = [((u + 1) / 2) * COLUMNS, clamp(v, 0, 1) ** (1 / SHEET_CROWN) * (ROWS - 1)];
      const [i, j] = [Math.floor(x), Math.min(ROWS - 2, Math.floor(y))];
      const along = (k: number) => spline(AROUND.map((dj) => {
        const row = clamp(j + dj, 0, ROWS - 1);
        return spline(AROUND.map((di) => now[index(i + di, row) * 3 + k]), x - i);
      }), y - j);
      return vec(along(0), along(1), along(2));
    };
  };
};
