import type { ContextCategoryId, ContextItem, ContextRequest, SessionContextReport } from '@/lib/opencode/session-context-report';
import type { State } from '@/sync/types';

export type ContextRow = {
  id: ContextCategoryId;
  tokens: number;
  count: number;
  items: ContextItem[];
};

export type ContextComposition = {
  total: number;
  estimated: boolean;
  rows: ContextRow[];
};

export const compactsAutomatically = ({ config }: Pick<State, 'config'>): boolean => (
  Object.keys(config).length > 0 && config.compaction?.auto !== false
);

const TRUSTED_OVERSHOOT = 1.15;

export const composeContext = (report: SessionContextReport): ContextComposition => {
  const estimate = report.categories.reduce((sum, category) => sum + category.tokens, 0);
  const measured = report.promptTokens > 0;
  const scale = measured && estimate > report.promptTokens ? report.promptTokens / estimate : 1;

  const rows = new Map<ContextCategoryId, ContextRow>();
  const add = (id: ContextCategoryId, tokens: number, count: number, items: ContextItem[]) => {
    if (tokens <= 0) return;
    const row = rows.get(id);
    if (!row) rows.set(id, { id, tokens, count, items });
    else rows.set(id, { id, tokens: row.tokens + tokens, count: row.count + count, items: [...row.items, ...items] });
  };
  for (const category of report.categories) {
    add(category.id, category.tokens * scale, category.count, category.items.map((item) => ({ ...item, tokens: item.tokens * scale })));
  }
  if (measured) {
    add('unattributed', report.promptTokens - estimate, 0, []);
    add('reply', report.replyTokens, 0, []);
  }

  return {
    total: measured ? report.promptTokens + report.replyTokens : estimate,
    estimated: !measured || estimate > report.promptTokens * TRUSTED_OVERSHOOT,
    rows: [...rows.values()].sort((a, b) => b.tokens - a.tokens),
  };
};

export type TileBox = { left: number; top: number; width: number; height: number };
export type ContextMapTile = TileBox & { ids: ContextCategoryId[]; tokens: number };

const SLIVER = 0.018;
const MAP_WIDTH = 480;
const MAP_HEIGHT = 144;

export const layoutTiles = <T extends { tokens: number }>(entries: readonly T[]): Array<T & TileBox> => {
  const total = entries.reduce((sum, entry) => sum + entry.tokens, 0);
  if (total <= 0) return [];
  const pending = [...entries].sort((a, b) => b.tokens - a.tokens);

  const tiles: Array<T & TileBox> = [];
  let [x, y, width, height, rest] = [0, 0, MAP_WIDTH, MAP_HEIGHT, total];
  while (pending.length > 0) {
    const side = Math.min(width, height);
    const thicknessOf = (tokens: number) => ((tokens / rest) * width * height) / side;
    const strip: typeof pending = [];
    let stripTokens = 0;
    let worst = Infinity;
    while (pending.length > 0) {
      const tokens = stripTokens + pending[0].tokens;
      const thickness = thicknessOf(tokens);
      const aspect = Math.max(...[...strip, pending[0]].map((entry) => {
        const length = (entry.tokens / tokens) * side;
        return Math.max(length / thickness, thickness / length);
      }));
      if (aspect > worst) break;
      worst = aspect;
      stripTokens = tokens;
      strip.push(...pending.splice(0, 1));
    }

    const thickness = thicknessOf(stripTokens);
    const vertical = width >= height;
    let offset = 0;
    for (const entry of strip) {
      const length = (entry.tokens / stripTokens) * side;
      const box = vertical
        ? { left: x, top: y + offset, width: thickness, height: length }
        : { left: x + offset, top: y, width: length, height: thickness };
      tiles.push({
        ...entry,
        left: (box.left / MAP_WIDTH) * 100,
        top: (box.top / MAP_HEIGHT) * 100,
        width: (box.width / MAP_WIDTH) * 100,
        height: (box.height / MAP_HEIGHT) * 100,
      });
      offset += length;
    }
    if (vertical) { x += thickness; width -= thickness; } else { y += thickness; height -= thickness; }
    rest -= stripTokens;
  }
  return tiles;
};

export const layoutMap = (rows: readonly ContextRow[]): ContextMapTile[] => {
  const total = rows.reduce((sum, row) => sum + row.tokens, 0);
  const slivers = rows.filter((row) => row.tokens / total < SLIVER);
  const blocks = rows.filter((row) => row.tokens / total >= SLIVER).map((row) => ({ ids: [row.id], tokens: row.tokens }));
  if (slivers.length > 0) blocks.push({ ids: slivers.map((row) => row.id), tokens: slivers.reduce((sum, row) => sum + row.tokens, 0) });
  return layoutTiles(blocks);
};

export type ContextRequestBar = {
  id: string;
  first: number;
  last: number;
  added: number;
  total: number;
  cacheHit: number;
  category: ContextCategoryId;
};

export const groupRequests = (requests: readonly ContextRequest[], maxBars: number): ContextRequestBar[] => {
  const count = Math.min(maxBars, requests.length);
  return Array.from({ length: count }, (_, index) => {
    const start = Math.floor((index * requests.length) / count);
    const group = requests.slice(start, Math.floor(((index + 1) * requests.length) / count));
    const largest = group.reduce((best, request) => (request.addedTokens > best.addedTokens ? request : best));
    const prompt = group.reduce((sum, request) => sum + request.promptTokens, 0);
    return {
      id: group[0].id,
      first: start + 1,
      last: start + group.length,
      added: group.reduce((sum, request) => sum + Math.max(0, request.addedTokens), 0),
      total: group[group.length - 1].promptTokens,
      cacheHit: prompt > 0 ? group.reduce((sum, request) => sum + request.cacheReadTokens, 0) / prompt : 0,
      category: largest.category,
    };
  });
};
