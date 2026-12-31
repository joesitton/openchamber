// The working mark: twelve round dots, a 4 by 4 grid without its corners, whose
// brightness moves in one of five ways. The browser never runs this file.
// `scripts/activity-masks.mjs` records each motion as an animated PNG mask, and
// `scripts/icons/status-marks.mjs` draws the still frame into the icon sprite.
// Run both generators after changing anything here.

const frac = (value) => value - Math.floor(value);
const triangle = (t) => 1 - Math.abs(2 * frac(t) - 1);
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// Rises over the last `up` of the loop and falls over the first `down`.
const pulse = (d, up, down) => (d > 1 - up ? ease((d - 1 + up) / up) : 1 - ease(d / down));

const TWINKLE_SEED = [0.1, 0.62, 0.35, 0.8, 0.45, 0.9, 0.2, 0.7, 0.55, 0.05, 0.75, 0.3, 0.85, 0.4, 0.15, 0.6];
// Clockwise around each ring, so `k` is the order a turning motion lights the dots in.
const OUTER = [[1, 0], [2, 0], [3, 1], [3, 2], [2, 3], [1, 3], [0, 2], [0, 1]];
const INNER = [[1, 1], [2, 1], [2, 2], [1, 2]];

export const GRID = 4;
export const DOTS = [
  ...OUTER.map(([x, y], k) => ({ x, y, k, outer: true })),
  ...INNER.map(([x, y], k) => ({ x, y, k, outer: false })),
];

// Dot centers and radius in the 14-unit box the mark was drawn in.
export const BOX = 14;
export const PITCH = 3.8;
export const RADIUS = 1.3;

/** Seconds per loop, and each dot's light from 0 to 1 at loop position `t`. */
export const MOTIONS = {
  twinkle: { seconds: 2.2, light: (dot, t) => triangle(t * (1 + (dot.x * 3 + dot.y) % 2) + TWINKLE_SEED[dot.y * GRID + dot.x]) ** 1.2 },
  sweep: {
    seconds: 1.6,
    light: (dot, t) => (dot.outer
      ? pulse(frac(t - dot.k / 8), 0.08, 0.6)
      : 0.8 * pulse(frac(t - (dot.k * 2 + 0.5) / 8), 0.12, 0.6)),
  },
  // Two heads half a ring apart look the same after half a turn, so a loop is half of the 2 s turn.
  comets: { seconds: 1, light: (dot, t) => (dot.outer ? pulse(frac(t - dot.k / 4), 0.16, 0.75) : 0.25) },
  ripple: { seconds: 1.6, light: (dot, t) => pulse(frac(t - (dot.outer ? 0.42 : 0)), 0.2, 0.75) },
  wave: { seconds: 1.6, light: (dot, t) => pulse(frac(t - (dot.x + dot.y - 1) * 0.19), 0.18, 0.5) },
};

/** An unlit dot stays at 20%, so the grid keeps its shape. */
export const dotOpacity = (motion, dot, t) => 0.2 + 0.8 * MOTIONS[motion].light(dot, t);

/** Every working session shows this one frame while animated indicators are off. */
export const STILL = { motion: 'sweep', at: 0.2 };
