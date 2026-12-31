import { expect, test } from 'bun:test';
import { nearGround, perchNear, releaseSpeed, stepFlight, takeOff, type Flight, type Room, type Span } from './throwing';

const ROOM: Room = { left: -8, right: 600, ceiling: -300 };
const REACH = 40;

const throwFrom = (x: number, y: number, vx: number, vy: number) => {
  let flight = takeOff(x, y, 0, { vx, vy });
  const path: Flight[] = [flight];
  while (!flight.settled && path.length < 5_000) {
    flight = stepFlight(flight, ROOM, 0.004);
    path.push(flight);
  }
  return { path, end: flight };
};

test('a thrown pet bounces inside the chat and settles upright on the composer', () => {
  for (const [vx, vy] of [[0, 0], [2_400, -2_200], [-2_400, -900], [700, 400]]) {
    const { path, end } = throwFrom(200, -150, vx, vy);
    expect(end.settled).toBe(true);
    expect(end.y).toBe(0);
    expect(Math.abs(end.angle % 360)).toBeLessThan(2);
    expect(path.every(({ x, y }) => x >= ROOM.left && x <= ROOM.right && y >= ROOM.ceiling && y <= 0)).toBe(true);
  }
});

test('a pet that turned right over in the air has its shadow back once it stands', () => {
  const { end } = throwFrom(0, 0, 600, -1_200);
  expect(Math.round(end.angle)).toBe(360);
  expect(nearGround(end.y, end.angle)).toBeGreaterThan(0.9);
  expect([nearGround(-18, 360), nearGround(0, 180)]).toEqual([0, 0]);
});

test('a hard throw comes back off the far wall', () => {
  const { path } = throwFrom(400, -150, 2_400, -200);
  const wall = path.findIndex(({ x }) => x === ROOM.right);
  expect(wall).toBeGreaterThan(0);
  expect(path[wall + 1].vx).toBeLessThan(0);
});

test('a pet dropped near its usual spot goes back to it', () => {
  expect(perchNear(30, ROOM, [], REACH)).toBe(0);
  expect(perchNear(120, ROOM, [], REACH)).toBe(120);
});

test('a pet that lands on another moves to the nearest gap', () => {
  const taken: Span[] = [[200, 290], [280, 360]];
  expect(perchNear(230, ROOM, taken, REACH)).toBe(200);
  expect(perchNear(330, ROOM, taken, REACH)).toBe(360);
});

test('with no gap left the pet goes home', () => {
  expect(perchNear(300, ROOM, [[20, 700]], REACH)).toBe(0);
});

test('a spot outside a chat that became narrower moves inside it', () => {
  expect(perchNear(900, ROOM, [], REACH)).toBe(ROOM.right);
});

test('the throw takes the speed of the last moves, and none after a pause', () => {
  const trail = [{ at: 0, x: 0, y: 0 }, { at: 950, x: 0, y: 0 }, { at: 1_000, x: 50, y: -25 }];
  expect(releaseSpeed(trail, 1_010)).toEqual({ vx: 1_000, vy: -500 });
  expect(releaseSpeed(trail, 1_400)).toEqual({ vx: 0, vy: 0 });
});
