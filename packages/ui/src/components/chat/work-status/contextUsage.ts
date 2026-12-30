
import { resolveUsageTone } from '@/lib/quota';
import { computeCacheHitRate, findLatestContextFill, type ContextFillMessage } from '@/stores/utils/tokenUtils';

type WorkStatusContextUsage =
  | {
    state: 'measured';
    totalTokens: number;
    limit: number;
    percent: number;
  }
  | { state: 'compacted'; limit: number };

export const DEFAULT_CONTEXT_LIMIT = 200_000;

export const computeContextUsage = (
  messages: readonly ContextFillMessage[],
  contextLimit: number,
): WorkStatusContextUsage | null => {
  const fill = findLatestContextFill(messages);
  if (!fill) return null;

  const limit = contextLimit > 0 ? contextLimit : DEFAULT_CONTEXT_LIMIT;
  if (fill.state === 'compacted') return { state: 'compacted', limit };

  return { state: 'measured', totalTokens: fill.totalTokens, limit, percent: (fill.totalTokens / limit) * 100 };
};

const OVERDUE_PERCENT = 110;

export const fillTowardTrim = (tokens: number, windowLimit: number, trimLimit: number | null | undefined) => {
  if (trimLimit === null || trimLimit === undefined || trimLimit <= 0 || trimLimit >= windowLimit) return null;
  const percent = (tokens / trimLimit) * 100;
  return { limit: trimLimit, percent, isOverdue: percent >= OVERDUE_PERCENT };
};

export const usageToneColor = (percent: number): string | undefined => {
  const tone = resolveUsageTone(Math.round(percent));
  if (tone === 'critical') return 'var(--status-error)';
  return tone === 'warn' ? 'var(--status-warning)' : undefined;
};

export const contextEpoch = (messages: readonly ContextFillMessage[]): string => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role === 'compaction' && message.status === 'completed' && !message.error) return message.id ?? '';
  }
  return '';
};

export const contextFillVersion = (messages: readonly ContextFillMessage[]): string | null => {
  const fill = findLatestContextFill(messages);
  return fill ? `${fill.state}:${messages[fill.index]?.id ?? fill.index}` : null;
};

export const computeLastReplyCacheHit = (messages: readonly ContextFillMessage[]): number | null => {
  const fill = findLatestContextFill(messages);
  if (fill?.state !== 'measured') return null;
  const hitRate = computeCacheHitRate(messages[fill.index]?.tokens);
  return hitRate.hasInput ? hitRate.percent : null;
};

type SessionTokenRecord = {
  tokens?: {
    input?: number;
    output?: number;
    reasoning?: number;
    cache?: { read?: number; write?: number };
  };
};

type SessionTokenTotals = {
  prompt: number;
  output: number;
  reasoning: number;
  cacheRead: number;
  cacheWrite: number;
  cacheHitPercent: number | null;
};

export const computeSessionTokenTotals = (session: SessionTokenRecord | null | undefined): SessionTokenTotals | null => {
  const tokens = session?.tokens;
  if (!tokens) return null;
  const cacheRead = tokens.cache?.read ?? 0;
  const cacheWrite = tokens.cache?.write ?? 0;
  const totals = {
    prompt: (tokens.input ?? 0) + cacheRead + cacheWrite,
    output: tokens.output ?? 0,
    reasoning: tokens.reasoning ?? 0,
    cacheRead,
    cacheWrite,
  };
  if (totals.prompt + totals.output + totals.reasoning <= 0) return null;
  const hitRate = computeCacheHitRate(tokens);
  return { ...totals, cacheHitPercent: hitRate.hasInput ? hitRate.percent : null };
};
