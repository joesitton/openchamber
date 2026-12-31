export const TAU = Math.PI * 2;

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));

export const lerp = (from: number, to: number, share: number): number => (1 - share) * from + share * to;

export const ease = (from: number, to: number, at: number): number => {
  const x = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

export const smooth = (x: number): number => ease(0, 1, x);

export const wave = (t: number, times = 1, phase = 0): number => Math.sin((t * times + phase) * Math.PI * 2);

export const sway = (t: number, phase = 0, times = 1): number => wave(t, times, phase);

type Keys = ReadonlyArray<readonly [at: number, value: number]>;

export const through = (at: number, keys: Keys): number => {
  const last = keys.length - 1;
  if (at <= keys[0][0]) return keys[0][1];
  if (at >= keys[last][0]) return keys[last][1];
  const slope = (i: number) => (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
  const tangent = (i: number) => {
    if (i === 0 || i === last) return 0;
    const [before, after] = [slope(i - 1), slope(i)];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const i = keys.findIndex(([key]) => key > at) - 1;
  const span = keys[i + 1][0] - keys[i][0];
  const s = (at - keys[i][0]) / span;
  return (2 * s ** 3 - 3 * s ** 2 + 1) * keys[i][1]
    + (s ** 3 - 2 * s ** 2 + s) * span * tangent(i)
    + (3 * s ** 2 - 2 * s ** 3) * keys[i + 1][1]
    + (s ** 3 - s ** 2) * span * tangent(i + 1);
};

export const flick = (t: number): number => {
  const q = ((((t % 1) + 1) % 1) - 0.2) / 0.5;
  return q > 0 && q < 1 ? Math.sin(Math.PI * q) * Math.sin(3 * Math.PI * q) : 0;
};
