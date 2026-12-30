import type { MagicContextSummary, MagicContextTrim } from '@/lib/magicContext';
import { ascendingIdCreatedAt } from '@/lib/opencode/ids';
import type { ContextRequest } from '@/lib/opencode/session-context-report';

export type TrimPoint = {
  id: string;
  index: number;
  at: number;
  before: number;
  after: number;
  summaries: MagicContextSummary[];
};

export type TrimDay = {
  sizes: number[];
  times: number[];
  trims: TrimPoint[];
  isToday: boolean;
  isWhole: boolean;
};

const dayStart = (time: number): number => new Date(time).setHours(0, 0, 0, 0);

export const lastTrimDay = (requests: readonly ContextRequest[], allRequests: boolean, trims: readonly MagicContextTrim[], now: number): TrimDay | null => {
  const summariesOf = new Map(trims.map((trim) => [trim.messageId, trim.summaries]));
  const steps = requests.flatMap((request) => {
    const at = ascendingIdCreatedAt(request.id, now);
    return at === null ? [] : [{ id: request.id, at, size: request.promptTokens }];
  });

  const found: TrimPoint[] = [];
  let waiting: MagicContextSummary[] = [];
  for (const [index, { id, at, size }] of steps.entries()) {
    const summaries = summariesOf.get(id);
    if (!summaries || index === 0) continue;
    waiting = [...waiting, ...summaries];
    const before = steps[index - 1].size;
    if (size >= before) continue;
    found.push({ id, index, at, before, after: size, summaries: waiting });
    waiting = [];
  }
  const last = found[found.length - 1];
  if (!last) return null;

  const day = dayStart(last.at);
  const first = steps.findIndex((step) => dayStart(step.at) === day);
  const shown = steps.slice(first).filter((step) => dayStart(step.at) === day);
  return {
    sizes: shown.map((step) => step.size),
    times: shown.map((step) => step.at),
    trims: found.filter((trim) => trim.index >= first).map((trim) => ({ ...trim, index: trim.index - first })),
    isToday: day === dayStart(now),
    isWhole: allRequests || first > 0,
  };
};

const TICK_STEPS = [5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];
const MAX_TICKS = 4;
const HEADROOM = 1.08;
const TOO_CLOSE = 0.12;

export const sizeScale = (sizes: readonly number[], limit: number | null) => {
  const top = Math.max(1, limit ?? 0, ...sizes) * HEADROOM;
  const step = TICK_STEPS.find((size) => top / size < MAX_TICKS) ?? top;
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, index) => index * step);
  return { top, ticks: ticks.filter((tick) => limit === null || Math.abs(tick - limit) / top > TOO_CLOSE) };
};

export const timeTicks = (count: number, wanted: number): number[] => {
  if (count === 0) return [];
  const ticks = Math.max(1, Math.min(wanted, count));
  return [...new Set(Array.from({ length: ticks }, (_, index) => Math.round((index * (count - 1)) / Math.max(1, ticks - 1))))];
};

export const nearestTrim = (trims: readonly TrimPoint[], index: number): number => (
  trims.reduce((best, trim, position) => (Math.abs(trim.index - index) < Math.abs(trims[best].index - index) ? position : best), 0)
);
