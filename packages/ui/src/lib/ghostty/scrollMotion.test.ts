import { describe, expect, test } from 'bun:test';

import { isNotchedWheel, TerminalScrollMotion } from './scrollMotion';

const CELL = 18;
const MIDDLE = { total: 1_000, offset: 500, len: 20 };

describe('isNotchedWheel', () => {
  test('tells a mouse wheel from a trackpad by the units each browser reports', () => {
    // Recorded from a real mouse in Firefox on macOS.
    expect(isNotchedWheel({ deltaMode: 1, wheelDeltaY: -60 })).toBe(true);
    // Chromium: whole ticks for a wheel, three per pixel for a trackpad.
    expect(isNotchedWheel({ deltaMode: 0, wheelDeltaY: -120 })).toBe(true);
    expect(isNotchedWheel({ deltaMode: 0, wheelDeltaY: 240 })).toBe(true);
    expect(isNotchedWheel({ deltaMode: 0, wheelDeltaY: -21 })).toBe(false);
    expect(isNotchedWheel({ deltaMode: 0 })).toBe(false);
  });
});

describe('TerminalScrollMotion', () => {
  test('a trackpad moves the text by exactly its pixels in the next frame', () => {
    const motion = new TerminalScrollMotion();
    motion.push(5, false);
    expect(motion.advance(0, CELL, MIDDLE)).toBe(0);
    expect(motion.shift).toBe(5);
    motion.push(20, false);
    expect(motion.advance(10, CELL, MIDDLE)).toBe(1);
    expect(motion.shift).toBe(7);
    motion.push(-10, false);
    expect(motion.advance(20, CELL, MIDDLE)).toBe(-1);
    expect(motion.shift).toBe(15);
    expect(motion.moving).toBe(false);
  });

  test('a wheel notch glides over several frames and travels its full distance', () => {
    const motion = new TerminalScrollMotion();
    motion.push(3 * CELL, true);
    const travelled: number[] = [];
    let offset = MIDDLE.offset;
    let now = 0;
    do {
      offset += motion.advance(now, CELL, { ...MIDDLE, offset });
      travelled.push((offset - MIDDLE.offset) * CELL + motion.shift);
      now += 10;
    } while (motion.moving && now < 1_000);
    expect(travelled[0]).toBeGreaterThan(0);
    expect(travelled[0]).toBeLessThan(3 * CELL);
    expect(travelled).toEqual([...travelled].sort((a, b) => a - b));
    expect(travelled.at(-1)).toBeCloseTo(3 * CELL, 6);
    expect(now).toBeGreaterThan(80);
    expect(now).toBeLessThan(300);
  });

  test('turning the wheel around drops what was left of the old direction', () => {
    const motion = new TerminalScrollMotion();
    motion.push(10 * CELL, true);
    motion.advance(0, CELL, MIDDLE);
    motion.push(-CELL, true);
    motion.advance(10, CELL, MIDDLE);
    const { shift } = motion;
    const rows = motion.advance(20, CELL, MIDDLE);
    expect(rows * CELL + motion.shift).toBeLessThan(shift);
  });

  test('stops flush at both ends, and when output removes the scrollback under it', () => {
    const motion = new TerminalScrollMotion();
    motion.push(-10_000, true);
    motion.advance(0, CELL, { total: 100, offset: 2, len: 20 });
    motion.push(-10_000, false);
    expect(motion.advance(10, CELL, { total: 100, offset: 2, len: 20 })).toBe(-2);
    expect(motion.shift).toBe(0);
    expect(motion.moving).toBe(false);

    motion.push(10_000, false);
    expect(motion.advance(20, CELL, { total: 100, offset: 78, len: 20 })).toBe(2);
    expect(motion.shift).toBe(0);

    motion.push(5, false);
    motion.advance(30, CELL, MIDDLE);
    expect(motion.shift).toBe(5);
    motion.advance(40, CELL, { total: 20, offset: 0, len: 20 });
    expect(motion.shift).toBe(0);
  });
});
