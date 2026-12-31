import { clamp } from './motion';

export type Span = readonly [from: number, to: number];
export type Room = { left: number; right: number; ceiling: number };
export type TrailPoint = { at: number; x: number; y: number };
type Speed = { vx: number; vy: number };
export type Flight = Speed & { x: number; y: number; angle: number; spin: number; thud: number; landed: boolean; settled: boolean };

const GRAVITY = 2_600;
const BOUNCE = 0.46;
const ROLL_LOSS = 7;
const FASTEST = { across: 2_400, up: 2_200, spin: 620 };
const RECENT_MS = 110;
const SHADELESS = { px: 18, degrees: 40 };

export const nearestUpright = (angle: number): number => 360 * Math.round(angle / 360);

export const nearGround = (y: number, angle: number): number => (
  clamp(1 + y / SHADELESS.px, 0, 1) * clamp(1 - Math.abs(angle - nearestUpright(angle)) / SHADELESS.degrees, 0, 1)
);

export const releaseSpeed = (trail: readonly TrailPoint[], now: number): Speed => {
  const recent = trail.filter(({ at }) => now - at < RECENT_MS);
  if (recent.length < 2) return { vx: 0, vy: 0 };
  const [first] = recent;
  const last = recent[recent.length - 1];
  const seconds = Math.max(0.012, (last.at - first.at) / 1000);
  return {
    vx: clamp((last.x - first.x) / seconds, -FASTEST.across, FASTEST.across),
    vy: clamp((last.y - first.y) / seconds, -FASTEST.up, FASTEST.up),
  };
};

export const takeOff = (x: number, y: number, angle: number, { vx, vy }: Speed): Flight => (
  { x, y, vx, vy, angle, spin: clamp(vx * 0.35, -FASTEST.spin, FASTEST.spin), thud: 0, landed: false, settled: false }
);

export const stepFlight = (before: Flight, room: Room, seconds: number): Flight => {
  const flight = { ...before, thud: 0 };
  flight.vy += GRAVITY * seconds;
  flight.x += flight.vx * seconds;
  flight.y += flight.vy * seconds;
  flight.angle += flight.spin * seconds;
  if (flight.x < room.left || flight.x > room.right) {
    flight.x = clamp(flight.x, room.left, room.right);
    flight.vx *= -BOUNCE;
    flight.spin *= -0.6;
    flight.thud = Math.min(3, Math.abs(flight.vx) / 260);
  }
  if (flight.y < room.ceiling) {
    flight.y = room.ceiling;
    flight.vy = Math.abs(flight.vy) * BOUNCE;
  }
  if (flight.y >= 0) {
    flight.y = 0;
    if (flight.vy > 60) flight.thud = Math.min(5.5, flight.vy / 230);
    const bounces = flight.vy > 150;
    flight.vy = bounces ? -flight.vy * BOUNCE : 0;
    if (bounces) flight.vx *= 0.8;
    flight.landed = true;
  }
  const tipped = flight.angle - nearestUpright(flight.angle);
  if (flight.landed) flight.spin += (-tipped * 150 - flight.spin * 15) * seconds;
  if (flight.y === 0 && flight.vy === 0) {
    flight.vx *= Math.exp(-ROLL_LOSS * seconds);
    flight.settled = Math.abs(flight.vx) < 25 && Math.abs(tipped) < 2 && Math.abs(flight.spin) < 25;
  }
  return flight;
};

export const perchNear = (wanted: number, { left, right }: Room, taken: readonly Span[], reach: number): number => {
  const x = clamp(wanted, left, right);
  const isHome = (at: number) => Math.abs(at) < reach;
  const isFree = (at: number) => at >= left && at <= right && taken.every(([from, to]) => at <= from || at >= to);
  if (isHome(x)) return 0;
  if (isFree(x)) return x;
  const [nearest] = taken.flat().filter(isFree).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  return nearest === undefined || isHome(nearest) ? 0 : nearest;
};
