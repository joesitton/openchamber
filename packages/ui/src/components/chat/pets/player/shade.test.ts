import { expect, test } from 'bun:test';
import { CLIPS, FLOOR } from '../model/clips';
import { paintShade, SHADE_WIDTH } from './shade';

type Draw = { alpha: number; from: number; to: number; x: number; width: number };

const SCALE = 2;
const drawn = (clip: 'stand' | 'arrives', cell = { x: 0, y: 0 }): Draw[] => {
  const draws: Draw[] = [];
  const ink: Parameters<typeof paintShade>[0] = {
    globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '',
    clearRect: () => undefined, fillRect: () => undefined,
    drawImage: (_image, _sx, sy, _sw, sh, x, _y, width) => {
      draws.push({ alpha: ink.globalAlpha, from: sy, to: sy + sh, x, width });
    },
  };
  const { left, right, top, bottom } = CLIPS[clip].frame;
  // SAFETY: the picture is only passed on to `drawImage`, which is a stub here.
  paintShade(ink, clip, { image: { width: 8, height: 8, close: () => undefined } as ImageBitmap, ...cell, width: (right - left) * SCALE, height: (top - bottom) * SCALE });
  return draws;
};

test('a shadow is cast only by what is near the ground, and most by what touches it', () => {
  const { top, bottom } = CLIPS.stand.frame;
  const draws = drawn('stand');
  const heights = draws.map(({ from }) => top - from / SCALE);
  expect(Math.max(...heights)).toBeLessThan(FLOOR + 8);
  expect(Math.min(...draws.map(({ to }) => top - to / SCALE))).toBeGreaterThanOrEqual(bottom);
  const touching = draws[0];
  const highest = draws[draws.length - 1];
  expect(touching.alpha).toBeGreaterThan(highest.alpha * 2);
});

test('a shadow lies under its pet in every clip and on every row of the sheet', () => {
  const middle = ({ x, width }: Draw, { left, right }: { left: number; right: number }) => x + (width * -left) / (right - left);
  const [standing] = drawn('stand');
  const [falling] = drawn('arrives');
  expect(middle(falling, CLIPS.arrives.frame)).toBeCloseTo(middle(standing, CLIPS.stand.frame), 5);
  expect(standing.x).toBeGreaterThanOrEqual(0);
  expect(standing.x + standing.width).toBeLessThanOrEqual(SHADE_WIDTH);
  expect(drawn('stand', { x: 0, y: 500 })[0].from).toBe(standing.from + 500);
});
