import { describe, expect, test } from 'bun:test';
import type { MagicContextTrim } from '@/lib/magicContext';
import type { ContextRequest } from '@/lib/opencode/session-context-report';
import { lastTrimDay, nearestTrim, sizeScale, timeTicks } from './trimDay';

const NOON = new Date(2026, 11, 30, 12).getTime();
const HOUR = 3_600_000;
const idAt = (time: number): string => `msg_${((BigInt(time) * BigInt(0x1000)) % (BigInt(1) << BigInt(48))).toString(16).padStart(12, '0')}abc`;
const request = (hoursAgo: number, promptTokens: number): ContextRequest => (
  { id: idAt(NOON - hoursAgo * HOUR), promptTokens, addedTokens: 0, cacheReadTokens: 0, category: 'chat' }
);
const trim = (hoursAgo: number, ...titles: string[]): MagicContextTrim => ({
  messageId: idAt(NOON - hoursAgo * HOUR), summaries: titles.map((title, index) => ({ title, start: index, end: index })),
});

describe('lastTrimDay', () => {
  test("shows today's requests with each trim's size before and after", () => {
    const day = lastTrimDay(
      [request(30, 50), request(4, 100), request(3, 300), request(2, 120), request(1, 200)], true, [trim(2, 'Fixed it')], NOON,
    );
    expect(day).toMatchObject({ sizes: [100, 300, 120, 200], isToday: true, isWhole: true });
    expect(day?.trims).toEqual([{ id: idAt(NOON - 2 * HOUR), index: 2, at: NOON - 2 * HOUR, before: 300, after: 120, summaries: [{ title: 'Fixed it', start: 0, end: 0 }] }]);
  });

  test('a trim the chat outgrew at once is no drop, and its summary goes to the next one', () => {
    const day = lastTrimDay(
      [request(4, 300), request(3, 310), request(2, 320), request(1, 100)], true, [trim(3, 'First'), trim(1, 'Second')], NOON,
    );
    expect(day?.trims.map(({ index, summaries }) => [index, summaries.map(({ title }) => title)])).toEqual([[3, ['First', 'Second']]]);
  });

  test('falls back to the last day with a trim', () => {
    const day = lastTrimDay([request(50, 10), request(30, 300), request(29, 100), request(1, 200)], true, [trim(29)], NOON);
    expect(day).toMatchObject({ sizes: [300, 100], isToday: false });
  });

  test('knows when the start of the day is missing', () => {
    expect(lastTrimDay([request(2, 300), request(1, 100)], false, [trim(1)], NOON)?.isWhole).toBe(false);
    expect(lastTrimDay([request(30, 9), request(2, 300), request(1, 100)], false, [trim(1)], NOON)?.isWhole).toBe(true);
  });

  test('is empty when no trim falls into the requests OpenCode returned', () => {
    expect(lastTrimDay([request(2, 300), request(1, 100)], true, [trim(9)], NOON)).toBeNull();
    expect(lastTrimDay([], true, [], NOON)).toBeNull();
  });
});

test('the size axis leaves room for the limit and never crowds it', () => {
  expect(sizeScale([120_000, 340_000], 300_000).ticks).toEqual([0, 100_000, 200_000]);
  expect(sizeScale([12_000], null).ticks).toEqual([0, 5_000, 10_000]);
  expect(sizeScale([120_000], 300_000).top).toBeGreaterThan(300_000);
});

test('time labels run from the first request to the last without repeats', () => {
  expect(timeTicks(119, 4)).toEqual([0, 39, 79, 118]);
  expect(timeTicks(2, 7)).toEqual([0, 1]);
  expect(timeTicks(1, 7)).toEqual([0]);
  expect(timeTicks(0, 7)).toEqual([]);
});

test('picks the closest trim to a point of the chart', () => {
  const day = lastTrimDay([request(5, 300), request(4, 100), request(3, 300), request(2, 300), request(1, 100)], true, [trim(4), trim(1)], NOON);
  expect(nearestTrim(day?.trims ?? [], 0)).toBe(0);
  expect(nearestTrim(day?.trims ?? [], 3)).toBe(1);
});
