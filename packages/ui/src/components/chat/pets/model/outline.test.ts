import { expect, test } from 'bun:test';
import type { Vector2 } from 'three';
import { outline } from './outline';
import { oval } from './surfaces';

const pairs = (points: readonly Vector2[]) => points.map(({ x, y }) => [Number(x.toFixed(6)), Number(y.toFixed(6))]);
const passesThrough = (points: readonly Vector2[], x: number, y: number) => points.some((point) => Math.hypot(point.x - x, point.y - y) < 1e-6);

test('straight steps, absolute and relative, give their corners', () => {
  expect(pairs(outline('M1 2H4V6L1 6z')[0])).toEqual([[1, 2], [4, 2], [4, 6], [1, 6], [1, 2]]);
  expect(pairs(outline('M1 2h3v4l-3 0z')[0])).toEqual([[1, 2], [4, 2], [4, 6], [1, 6], [1, 2]]);
});

test('numbers may run together', () => {
  expect(pairs(outline('M0 0l1.5.5-1-.25')[0])).toEqual([[0, 0], [1.5, 0.5], [0.5, 0.25]]);
});

test('a curve goes through its middle', () => {
  expect(passesThrough(outline('M0 0C0 4 8 4 8 0')[0], 4, 3)).toBe(true);
  expect(passesThrough(outline('M0 0Q4 4 8 0')[0], 4, 2)).toBe(true);
});

test('an oval of two arcs keeps its size', () => {
  const [points] = outline(oval(20, 30, 8, 4));
  for (const { x, y } of points) expect(((x - 20) / 8) ** 2 + ((y - 30) / 4) ** 2).toBeCloseTo(1, 6);
  for (const [x, y] of [[12, 30], [28, 30], [20, 26], [20, 34]]) expect(passesThrough(points, x, y)).toBe(true);
});

test('each move starts a new outline', () => {
  expect(outline('M0 0h1v1zM5 5h1v1z').map((points) => pairs(points)[0])).toEqual([[0, 0], [5, 5]]);
});

test('a path that cannot be read is refused', () => {
  expect(() => outline('M0 0S1 1 2 2')).toThrow('Unknown path command');
  expect(() => outline('M0 0L1')).toThrow('Wrong number of values');
});
