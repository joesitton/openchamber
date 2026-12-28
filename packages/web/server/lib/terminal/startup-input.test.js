import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createStartupInput } from './startup-input.js';

describe('startup input', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('delivers early keys in order after the device attributes reply', () => {
    const written = [];
    const input = createStartupInput((data) => written.push(data));
    expect(input.hold('a')).toBe(true);
    expect(input.hold('b')).toBe(true);
    input.onOutput(['\u001b[?2031;2$y']);
    expect(written).toEqual([]);
    input.onOutput(['\u001b[?1;2c']);
    expect(written).toEqual(['a', 'b']);
    expect(input.hold('c')).toBe(false);
    vi.runAllTimers();
    expect(written).toEqual(['a', 'b']);
  });

  it('delivers early keys to a program that never asks', () => {
    const written = [];
    const input = createStartupInput((data) => written.push(data));
    input.hold('a');
    input.onOutput([]);
    expect(written).toEqual([]);
    vi.runAllTimers();
    expect(written).toEqual(['a']);
    expect(input.hold('b')).toBe(false);
  });
});
