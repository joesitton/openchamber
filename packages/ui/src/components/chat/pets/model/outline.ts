import { Path, type Vector2 } from 'three';

type Point = { x: number; y: number };

const VALUES_PER_STEP = new Map([['M', 2], ['L', 2], ['H', 1], ['V', 1], ['C', 6], ['Q', 4], ['A', 7], ['Z', 0]]);
const POINTS_PER_CURVE = 20;

const arcTo = (path: Path, from: Point, values: readonly number[], to: Point): void => {
  const [givenRx, givenRy, tilt, large, sweep] = values;
  if (tilt !== 0) throw new Error('Tilted arcs are not supported');
  const [hx, hy] = [(from.x - to.x) / 2, (from.y - to.y) / 2];
  const grow = Math.max(1, Math.sqrt((hx / givenRx) ** 2 + (hy / givenRy) ** 2));
  const [rx, ry] = [givenRx * grow, givenRy * grow];
  const spread = (rx * hy) ** 2 + (ry * hx) ** 2;
  const share = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - spread) / spread));
  const [ox, oy] = [(share * rx * hy) / ry, (-share * ry * hx) / rx];
  const start = Math.atan2((hy - oy) / ry, (hx - ox) / rx);
  let turn = Math.atan2((-hy - oy) / ry, (-hx - ox) / rx) - start;
  if (sweep && turn < 0) turn += Math.PI * 2;
  if (!sweep && turn > 0) turn -= Math.PI * 2;
  path.absellipse(ox + (from.x + to.x) / 2, oy + (from.y + to.y) / 2, rx, ry, start, start + turn, !sweep, 0);
};

const readPaths = (d: string): Path[] => {
  const paths: Path[] = [];
  let path = new Path();
  let at: Point = { x: 0, y: 0 };
  let first = at;
  for (const [, letter, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const name = letter.toUpperCase();
    const size = VALUES_PER_STEP.get(name);
    if (size === undefined) throw new Error(`Unknown path command ${letter}`);
    if (name === 'Z') {
      path.autoClose = true;
      at = first;
      continue;
    }
    const numbers = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (numbers.length === 0 || numbers.length % size !== 0) throw new Error(`Wrong number of values after ${letter} in ${d}`);
    for (let i = 0; i < numbers.length; i += size) {
      const origin = letter === name ? { x: 0, y: 0 } : at;
      const values = numbers.slice(i, i + size);
      const x = (index: number) => values[index] + origin.x;
      const y = (index: number) => values[index] + origin.y;
      const to = {
        x: name === 'V' ? at.x : x(name === 'H' ? 0 : size - 2),
        y: name === 'H' ? at.y : y(size - 1),
      };
      if (name === 'M' && i === 0) {
        path = new Path();
        paths.push(path);
        path.moveTo(to.x, to.y);
        first = to;
      } else if (name === 'C') path.bezierCurveTo(x(0), y(1), x(2), y(3), to.x, to.y);
      else if (name === 'Q') path.quadraticCurveTo(x(0), y(1), to.x, to.y);
      else if (name === 'A') arcTo(path, at, values, to);
      else path.lineTo(to.x, to.y);
      at = to;
    }
  }
  return paths;
};

const known = new Map<string, Vector2[][]>();

export const outline = (d: string): Vector2[][] => {
  const before = known.get(d);
  if (before) return before;
  const read = readPaths(d).map((path) => path.getPoints(POINTS_PER_CURVE));
  known.set(d, read);
  return read;
};
