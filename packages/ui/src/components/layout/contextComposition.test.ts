import { describe, expect, test } from 'bun:test';
import { computeContextUsage } from '@/components/chat/work-status/contextUsage';
import type { ContextCategory, SessionContextReport } from '@/lib/opencode/session-context-report';
import { compactsAutomatically, composeContext, groupRequests, layoutMap } from './contextComposition';

const category = (id: ContextCategory['id'], tokens: number, items: ContextCategory['items'] = []): ContextCategory => ({ id, tokens, count: items.length, items });

const report = (over: Partial<SessionContextReport>): SessionContextReport => ({
  promptTokens: 0, replyTokens: 0, compactionTrigger: null, modelKey: null, categories: [], requests: [], allRequests: true, ...over,
});

const tokensOf = (rows: ReadonlyArray<{ id: string; tokens: number }>) => Object.fromEntries(rows.map((row) => [row.id, row.tokens]));

test('automatic compaction is on unless the loaded config turns it off', () => {
  expect(compactsAutomatically({ config: { model: 'p/m' } })).toBe(true);
  expect(compactsAutomatically({ config: { compaction: { auto: true } } })).toBe(true);
  expect(compactsAutomatically({ config: { compaction: { auto: false } } })).toBe(false);
  expect(compactsAutomatically({ config: {} })).toBe(false);
});

describe('composeContext', () => {
  test('adds up to the total the readout and Work Status show', () => {
    // A recorded reply: OpenCode counts the 59,475-token prompt, the readout also counts the 19 tokens written back.
    const reply = { role: 'assistant', tokens: { input: 737, output: 19, reasoning: 0, cache: { read: 58_738, write: 0 } } };
    const readout = computeContextUsage([reply], 200_000);
    const composed = composeContext(report({
      promptTokens: 59_475,
      replyTokens: 19,
      categories: [category('files', 25_021), category('shell', 19_242), category('cm_catalog', 15_624)],
    }));

    expect(composed.total).toBe(59_494);
    expect(readout).toMatchObject({ state: 'measured', totalTokens: composed.total });
    expect(composed.rows.reduce((sum, row) => sum + row.tokens, 0)).toBe(59_494);
    expect(tokensOf(composed.rows).reply).toBe(19);
    expect(composed.estimated).toBe(false);
  });

  test('scales an estimate a little above the prompt down to it, items included', () => {
    const composed = composeContext(report({
      promptTokens: 1_000,
      categories: [category('files', 880, [{ id: 'a', label: 'a.ts', tokens: 440 }]), category('chat', 220)],
    }));
    expect(tokensOf(composed.rows)).toEqual({ files: 800, chat: 200 });
    expect(composed.rows[0].items[0].tokens).toBe(400);
    expect(composed.estimated).toBe(false);
  });

  test('names what the estimate cannot explain instead of stretching the categories', () => {
    const composed = composeContext(report({ promptTokens: 1_000, categories: [category('files', 600)] }));
    expect(tokensOf(composed.rows)).toEqual({ files: 600, unattributed: 400 });
  });

  test('marks the split as estimated when it misses the prompt by too much to trust', () => {
    const composed = composeContext(report({ promptTokens: 1_000, categories: [category('files', 1_500), category('chat', 500)] }));
    expect(tokensOf(composed.rows)).toEqual({ files: 750, chat: 250 });
    expect(composed.total).toBe(1_000);
    expect(composed.estimated).toBe(true);
  });

  test('after a compaction the sizes are estimates until the next reply', () => {
    // Recorded after a compaction: no measured prompt, 15,417 estimated tokens.
    const composed = composeContext(report({
      categories: [category('cm_catalog', 10_549), category('baseline', 2_232), category('agents_local', 1_628), category('compaction', 646), category('skills', 362)],
    }));
    expect(composed.estimated).toBe(true);
    expect(composed.total).toBe(15_417);
    expect(tokensOf(composed.rows).unattributed).toBeUndefined();
  });

  test('joins categories that share an id and lists the largest first', () => {
    const composed = composeContext(report({
      promptTokens: 100,
      categories: [category('unattributed', 10), category('files', 60), category('unattributed', 5)],
    }));
    expect(composed.rows.map((row) => [row.id, row.tokens])).toEqual([['files', 60], ['unattributed', 40]]);
  });

  test('keeps how many items a category really holds, since only the largest are listed', () => {
    const { rows } = composeContext(report({ promptTokens: 100, categories: [{ ...category('files', 100, [{ id: 'a', label: 'a.ts', tokens: 60 }]), count: 30 }] }));
    expect(rows[0]).toMatchObject({ count: 30, items: [{ id: 'a' }] });
  });

  test('a session without requests has nothing to show', () => {
    expect(composeContext(report({}))).toEqual({ total: 0, estimated: true, rows: [] });
  });
});

describe('layoutMap', () => {
  const area = (tile: { width: number; height: number }) => (tile.width * tile.height) / 100;

  test('gives every tile its share of the area and folds slivers together', () => {
    const { rows } = composeContext(report({
      promptTokens: 1_000,
      categories: [category('files', 500), category('shell', 300), category('cm_catalog', 185), category('chat', 9), category('reasoning', 6)],
    }));
    const tiles = layoutMap(rows);
    expect(tiles.map((tile) => tile.ids)).toEqual([['files'], ['shell'], ['cm_catalog'], ['chat', 'reasoning']]);
    expect(area(tiles[0])).toBeCloseTo(50, 5);
    expect(area(tiles[3])).toBeCloseTo(1.5, 5);
    expect(tiles.reduce((sum, tile) => sum + area(tile), 0)).toBeCloseTo(100, 5);
  });

  test('keeps every tile inside the map without overlaps', () => {
    const { rows } = composeContext(report({
      promptTokens: 1_000,
      categories: [category('files', 300), category('shell', 250), category('cm_catalog', 200), category('chat', 150), category('skills', 100)],
    }));
    const tiles = layoutMap(rows);
    for (const [index, tile] of tiles.entries()) {
      expect(tile.left + tile.width).toBeLessThanOrEqual(100.0001);
      expect(tile.top + tile.height).toBeLessThanOrEqual(100.0001);
      for (const other of tiles.slice(index + 1)) {
        const apart = tile.left + tile.width <= other.left + 1e-6 || other.left + other.width <= tile.left + 1e-6
          || tile.top + tile.height <= other.top + 1e-6 || other.top + other.height <= tile.top + 1e-6;
        expect(apart).toBe(true);
      }
    }
  });

  test('an empty context has no tiles', () => {
    expect(layoutMap([])).toEqual([]);
  });
});

describe('groupRequests', () => {
  const request = (id: number, promptTokens: number, addedTokens: number, cacheReadTokens: number, category: ContextCategory['id'] = 'files') => ({
    id: `msg_${id}`, promptTokens, addedTokens, cacheReadTokens, category,
  });

  test('keeps one bar per request while they fit', () => {
    const bars = groupRequests([request(1, 100, 100, 0), request(2, 150, 50, 100, 'shell')], 48);
    expect(bars).toEqual([
      { id: 'msg_1', first: 1, last: 1, added: 100, total: 100, cacheHit: 0, category: 'files' },
      { id: 'msg_2', first: 2, last: 2, added: 50, total: 150, cacheHit: 2 / 3, category: 'shell' },
    ]);
  });

  test('joins neighbours in a long session without losing tokens', () => {
    const requests = [request(1, 100, 100, 0), request(2, 110, 10, 100), request(3, 200, 90, 110, 'shell'), request(4, 210, 10, 200)];
    const bars = groupRequests(requests, 2);
    expect(bars).toHaveLength(2);
    expect(bars[1]).toEqual({ id: 'msg_3', first: 3, last: 4, added: 100, total: 210, cacheHit: 310 / 410, category: 'shell' });
  });

  test('a prompt that shrank adds nothing', () => {
    expect(groupRequests([request(1, 50, -40, 0)], 48)[0].added).toBe(0);
  });
});
