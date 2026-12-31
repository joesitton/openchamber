import { expect, test } from 'bun:test';
import { CLIPS } from '../model/clips';
import { LAPTOP_CLIPS } from '../model/laptopMoves';
import { orderKey, sheetOf, stillFrameOf, type ClipOrder } from './clipProtocol';

const order: ClipOrder = { look: { kind: 'cat', coat: 0, hasHat: false }, clip: 'stand', width: 98, still: false };

test('a still is kept apart from the whole clip and holds one picture', () => {
  expect(orderKey({ ...order, still: true })).not.toBe(orderKey(order));
  expect(sheetOf({ ...order, still: true })).toEqual({ frames: 1, columns: 1, rows: 1 });
});

test('a sheet has room for every frame of its clip', () => {
  const { frames, columns, rows } = sheetOf(order);
  expect(frames).toBe(CLIPS.stand.frames);
  expect(columns * rows).toBeGreaterThanOrEqual(frames);
  expect(columns * (rows - 1)).toBeLessThan(frames);
});

test('a laptop clip has its own key and room for its own frames', () => {
  const laptop: ClipOrder = { look: null, clip: 'tossed', width: 98, still: false };
  expect(orderKey(laptop)).not.toBe(orderKey({ ...laptop, clip: 'lobbed' }));
  expect(orderKey(laptop)).not.toBe(orderKey({ ...laptop, width: 99 }));
  expect(sheetOf(laptop).frames).toBe(LAPTOP_CLIPS.tossed.frames);
});

test('the still of a clip that plays once shows how it ends', () => {
  expect(stillFrameOf('failed')).toBe(CLIPS.failed.frames - 1);
  expect(stillFrameOf('stand')).toBe(0);
});
