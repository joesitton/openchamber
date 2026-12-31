import { FLOOR } from '../model/clips';

const HANDS = [{ x: -19.4, side: -1 }, { x: 19.4, side: 1 }] as const;
const HAND_Y = 17.8;
const THROWN_AT_S = 0.34;
const DRAG = 3;
const LANDS_ABOVE_FLOOR = 0.6;
const COLORS = ['#4fd67c', '#ffcf5c', '#ff8d7a', '#7ab8ff', '#4fd67c'];

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const ease = (from: number, to: number, value: number): number => {
  const amount = clamp((value - from) / (to - from));
  return amount * amount * (3 - 2 * amount);
};
const scatter = (seed: number): number => {
  const value = Math.sin(seed * 127.1 + 3.7) * 43758.5453;
  return value - Math.floor(value);
};

const BITS = Array.from({ length: 44 }, (_, index) => {
  const { x, side } = HANDS[index % 2];
  const lean = -1.05 + scatter(index) * 1.8;
  const speed = 24.8 + scatter(index + 50) * 57.1;
  return {
    x, across: Math.sin(lean) * speed * side, up: Math.cos(lean) * speed,
    from: THROWN_AT_S + scatter(index + 70) * 0.07, sink: 23.8 + scatter(index + 90) * 19,
    spin: (3 + scatter(index + 20) * 6) * side, flip: 5 + scatter(index + 30) * 6,
    color: COLORS[index % COLORS.length], inFront: index % 4 < 2,
  };
});

export const throwConfetti = (ink: CanvasRenderingContext2D, seconds: number, inFront: boolean): void => {
  const ground = -FLOOR - LANDS_ABOVE_FLOOR;
  for (const bit of BITS) {
    const age = seconds - bit.from;
    if (age <= 0 || bit.inFront !== inFront) continue;
    const slowed = (1 - Math.exp(-age * DRAG)) / DRAG;
    const y = -HAND_Y - bit.up * slowed + bit.sink * (age - slowed);
    const hasLanded = y >= ground;
    const grown = ease(0, 0.1, age);
    const landsAt = (ground + HAND_Y + bit.up / DRAG) / bit.sink + 1 / DRAG;
    ink.save();
    ink.globalAlpha = 1 - ease(landsAt + 0.1, landsAt + 0.55, age);
    ink.translate(bit.x + bit.across * slowed, Math.min(y, ground));
    ink.rotate(hasLanded ? 0 : age * bit.spin);
    ink.scale(grown, grown * (hasLanded ? 0.4 : 0.35 + 0.65 * Math.abs(Math.cos(age * bit.flip))));
    ink.fillStyle = bit.color;
    ink.fillRect(-1.33, -0.95, 2.67, 1.9);
    ink.restore();
  }
};
