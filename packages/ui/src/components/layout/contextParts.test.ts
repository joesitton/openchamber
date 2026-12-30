import { describe, expect, test } from 'bun:test';
import type { ContextCategoryId, ContextItem } from '@/lib/opencode/session-context-report';
import type { ContextRow } from './contextComposition';
import { layoutParts, shellKind, splitRows, zoomBox } from './contextParts';

const row = (id: ContextCategoryId, tokens: number, items: ContextItem[], count = items.length): ContextRow => ({ id, tokens, count, items });
const item = (label: string, tokens: number): ContextItem => ({ id: label, label, tokens });

const COMMANDS = [
  ['rg -n "git status" src', 'read'],
  ['cd /repo && sed -n 1,20p a.ts', 'read'],
  ['cd "/my repo"; CI=1 bunx vitest run a.test.js', 'checks'],
  ['bun run --cwd packages/ui test src', 'checks'],
  ['time git log --oneline', 'git'],
  ['gh pr view 12', 'git'],
  ['sqlite3 -readonly a.db "select 1"', 'database'],
  ['node build.mjs', 'other'],
  ['github-cli', 'other'],
  ['', 'other'],
] as const;
for (const [command, kind] of COMMANDS) {
  test(`"${command}" counts as ${kind}`, () => {
    expect(shellKind(command)).toBe(kind);
  });
}

describe('splitRows', () => {
  test('splits shell output by kind of command and keeps what OpenCode left out apart', () => {
    const parts = splitRows([row('shell', 1_000, [item('rg a', 300), item('git log', 200), item('ls', 100)], 40)]);
    expect(parts).toEqual([
      { type: 'kind', kind: 'read', id: 'kind/read', tokens: 400 },
      { type: 'kind', kind: 'git', id: 'kind/git', tokens: 200 },
      { type: 'rest', id: 'rest/shell', count: 37, tokens: 400 },
    ]);
  });

  test('splits other categories by item and adds up to the category', () => {
    const items = Array.from({ length: 20 }, (_, index) => item(`${index}.ts`, 100 - index));
    const total = items.reduce((sum, { tokens }) => sum + tokens, 0);
    const parts = splitRows([row('files', total, items)]);
    expect(parts).toHaveLength(12);
    expect(parts[11]).toMatchObject({ type: 'rest', count: 9 });
    expect(parts.reduce((sum, { tokens }) => sum + tokens, 0)).toBe(total);
  });

  test('several categories stay whole under the ID their rows use, and one without items has nothing to show', () => {
    expect(splitRows([row('skills', 20, [item('a', 20)]), row('mcp', 10, [])]).map(({ id }) => id)).toEqual(['skills', 'mcp']);
    expect(splitRows([row('baseline', 20, [])])).toEqual([]);
  });
});

test('the opened block fills the map and the others keep their place beside it', () => {
  const [open, beside, below] = [
    { left: 0, top: 0, width: 50, height: 50 },
    { left: 50, top: 0, width: 50, height: 50 },
    { left: 0, top: 50, width: 50, height: 50 },
  ];
  expect(zoomBox(open, open)).toEqual({ left: 0, top: 0, width: 100, height: 100 });
  expect(zoomBox(beside, open).left).toBe(100);
  expect(zoomBox(below, open).top).toBe(100);
});

test('parts cover the whole map', () => {
  const tiles = layoutParts(splitRows([row('files', 600, [item('a', 300), item('b', 200), item('c', 100)])]));
  expect(tiles.reduce((sum, { width, height }) => sum + width * height, 0)).toBeCloseTo(10_000);
});
