import React from 'react';
import { CONTEXT_CATEGORIES } from '@/components/layout/contextCategories';
import { composeContext, type ContextComposition } from '@/components/layout/contextComposition';
import { formatShare, formatTokens } from '@/components/layout/contextFormat';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useContextWindowLimits } from '@/hooks/useContextWindowLimits';
import { useMagicContext } from '@/hooks/useMagicContext';
import { useSessionContextReport } from '@/hooks/useSessionContextReport';
import { useI18n } from '@/lib/i18n';
import type { Message } from '@/lib/opencode/model';
import { selectSessionCostSettings, useSessionCostSettingsStore } from '@/stores/useSessionCostSettingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { isUnechoedOptimistic } from '@/sync/optimistic';
import { useSessionMessagesSelector } from '@/sync/sync-context';
import { computeContextUsage, computeLastReplyCacheHit, contextEpoch, contextFillVersion, usageToneColor } from './contextUsage';
import { useReportWorkStatusPresence } from './presenceContext';
import { SESSION_COST_LEVEL_COLOR, sessionCostLevel } from './sessionCostLevel';
import { formatCost } from './subagentCost';
import { WorkStatusTouchContext } from './touchContext';
import { useSessionMessagesPending } from './useSessionPending';
import { useSubagentCostRollup } from './useSubagentCostRollup';
import { WorkStatusCollapsibleSection, WorkStatusMeter, WorkStatusNote, WorkStatusRow, WorkStatusRowAction, WorkStatusValue } from './WorkStatusPrimitives';
import { WorkStatusTrimTooltip } from './WorkStatusTrimTooltip';
import { WorkStatusWarmingToggle } from './WorkStatusWarmingToggle';

const UNKNOWN_PERCENT = '\u2014';
const LARGEST_SHOWN = 3;
const OVERDUE_PERCENT = 110;

const formatPercent = (percent: number): string => `${Math.min(percent, 999).toFixed(1)}%`;

const ContextSizes: React.FC<{ composition: ContextComposition }> = ({ composition }) => {
  const { t } = useI18n();
  const { rows, total, estimated } = composition;
  const limit = rows.length > LARGEST_SHOWN + 1 ? LARGEST_SHOWN : rows.length;
  const sizes: Array<{ key: string; label: string; color: string; tokens: number }> = rows.slice(0, limit).map((row) => ({
    key: row.id,
    label: t(CONTEXT_CATEGORIES[row.id].labelKey),
    color: CONTEXT_CATEGORIES[row.id].color,
    tokens: row.tokens,
  }));
  if (rows.length > limit) {
    sizes.push({
      key: 'other',
      label: t('contextComposition.category.other'),
      color: 'var(--muted-foreground)',
      tokens: rows.slice(limit).reduce((sum, row) => sum + row.tokens, 0),
    });
  }
  const mark = estimated ? '~' : '';
  return (
    <>
      {sizes.map(({ key, label, color, tokens }) => (
        <WorkStatusRow
          key={key}
          leading={(
            <span className="inline-flex size-[0.8125rem] shrink-0 items-center justify-center">
              <span className="size-[0.4375rem] rounded-full" style={{ backgroundColor: color }} />
            </span>
          )}
          label={label}
          value={(
            <>
              <bdi>{mark}{formatTokens(tokens)}</bdi>
              <bdi className="min-w-[2.75em] text-end text-muted-foreground">{mark}{formatShare(tokens / total)}</bdi>
            </>
          )}
        />
      ))}
    </>
  );
};

export const WorkStatusContextUsageSection: React.FC<{
  sessionId: string | null;
  directory: string | null;
  visible: boolean;
}> = ({ sessionId, directory, visible }) => {
  const { t } = useI18n();
  const touch = React.useContext(WorkStatusTouchContext);
  const { context: contextLimit } = useContextWindowLimits(sessionId, directory ?? undefined);

  const selectContextMetrics = React.useCallback(
    (messages: Message[]) => ({
      usage: computeContextUsage(messages, contextLimit),
      cacheHit: computeLastReplyCacheHit(messages),
      version: contextFillVersion(messages),
      epoch: contextEpoch(messages),
      sending: messages.some(isUnechoedOptimistic),
    }),
    [contextLimit],
  );
  const { usage, cacheHit, version, epoch, sending } = useSessionMessagesSelector(
    sessionId ?? '',
    directory ?? undefined,
    selectContextMetrics,
    (prev, next) => {
      if (prev.cacheHit !== next.cacheHit || prev.version !== next.version || prev.epoch !== next.epoch || prev.sending !== next.sending) return false;
      const a = prev.usage;
      const b = next.usage;
      if (a === b) return true;
      if (!a || !b || a.state !== b.state || a.limit !== b.limit) return false;
      return a.state === 'compacted' || (b.state === 'measured' && a.totalTokens === b.totalTokens);
    },
  );

  const { totalCost, ownCost, subagentCost, subagentCount } = useSubagentCostRollup(sessionId);
  const cost = totalCost !== null && totalCost > 0 ? totalCost : null;
  const costSettings = useSessionCostSettingsStore(selectSessionCostSettings);
  const costLevel = cost !== null && costSettings.sessionCostAlertsEnabled
    ? sessionCostLevel(cost, { warn: costSettings.sessionCostWarnThreshold, critical: costSettings.sessionCostCriticalThreshold })
    : null;

  const { report, failed, retry } = useSessionContextReport({ sessionId, directory, version, epoch, sending, visible });
  const { context: magicContext } = useMagicContext(sessionId, directory, report);
  const measured = usage?.state === 'measured';
  const expanded = useUIStore((state) => state.workStatusExpandedSections.context === true);
  const sizesPending = visible && expanded && measured && !report && !failed;
  const composition = React.useMemo(() => (report && measured ? composeContext(report) : null), [measured, report]);
  const segments = React.useMemo(() => (composition?.rows ?? []).map((row) => ({
    key: row.id,
    share: row.tokens / (composition?.total ?? 1),
    color: CONTEXT_CATEGORIES[row.id].color,
  })), [composition]);

  const messagesPending = useSessionMessagesPending(sessionId, directory);
  useReportWorkStatusPresence('context', usage !== null, usage === null && messagesPending);
  if (usage === null) return null;

  const trimLimit = magicContext?.limit ?? null;
  const toTrim = usage.state === 'measured' && magicContext && trimLimit !== null && trimLimit < usage.limit
    ? { limit: trimLimit, used: usage.totalTokens, percent: (usage.totalTokens / trimLimit) * 100, trims: magicContext.trims }
    : null;
  const windowPercent = usage.state === 'measured' ? usage.percent : null;
  const percent = toTrim?.percent ?? windowPercent;
  const windowTone = windowPercent === null ? undefined : usageToneColor(windowPercent);
  const trimTone = toTrim && toTrim.percent >= OVERDUE_PERCENT ? 'var(--status-warning)' : undefined;
  const toneColor = toTrim ? trimTone : windowTone;
  const cacheHitText = cacheHit !== null ? `${cacheHit.toFixed(1)}%` : null;
  const costBreakdown = cost !== null && subagentCount > 0 && subagentCost > 0
    ? t('chat.workStatus.cost.breakdown', {
      session: formatCost(ownCost),
      subagents: formatCost(subagentCost),
    }).split(' · ').map((part, index, parts) => (
      <React.Fragment key={part}>
        <span className="whitespace-nowrap">{index < parts.length - 1 ? `${part} ·` : part}</span>
        {index < parts.length - 1 ? ' ' : null}
      </React.Fragment>
    ))
    : null;

  const reading = (
    <>
      <WorkStatusMeter percent={percent ?? 0} color={toneColor ?? 'var(--muted-foreground)'} segments={segments} />
      {usage.state === 'compacted' ? (
        <WorkStatusNote tooltip={t('contextUsage.compacted.description')}>{t('contextUsage.compacted.short')}</WorkStatusNote>
      ) : null}
      {touch && costBreakdown ? <WorkStatusNote>{costBreakdown}</WorkStatusNote> : null}
      {touch && cacheHitText !== null ? (
        <WorkStatusRow
          icon="database-2"
          label={t('chat.workStatus.replyCacheHit')}
          tooltip={t('chat.workStatus.replyCacheHitDescription')}
          value={<WorkStatusValue>{cacheHitText}</WorkStatusValue>}
        />
      ) : null}
      {!touch && (costBreakdown || cacheHitText !== null) ? (
        <div className="mx-1.5 mb-1 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 text-[0.6875rem] leading-4 tabular-nums text-muted-foreground">
          {cacheHitText !== null ? (
            <Tooltip delayDuration={300}>
              <TooltipTrigger asChild>
                <span tabIndex={0} className="shrink-0">{t('chat.workStatus.replyCacheShort', { value: cacheHitText })}</span>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={4}>
                <span className="flex flex-col gap-0.5">
                  <span>{t('chat.workStatus.replyCacheHit')}</span>
                  <span className="text-muted-foreground">{t('chat.workStatus.replyCacheHitDescription')}</span>
                </span>
              </TooltipContent>
            </Tooltip>
          ) : null}
          <span className={cacheHitText === null ? 'ms-auto min-w-0' : 'min-w-0'}>{costBreakdown}</span>
        </div>
      ) : null}
    </>
  );

  return (
    <WorkStatusCollapsibleSection
      id="context"
      title={t('chat.workStatus.context.label')}
      icon="donut-chart"
      wrapSummary
      hold={sizesPending}
      summaryTooltip={toTrim ? <WorkStatusTrimTooltip limit={toTrim.limit} used={toTrim.used} trims={toTrim.trims} report={report} /> : undefined}
      summary={(
        <>
          {toTrim ? (
            <bdi><span style={toneColor ? { color: toneColor } : undefined}>{formatTokens(toTrim.used)}</span> / {formatTokens(toTrim.limit)}</bdi>
          ) : (
            <span style={toneColor ? { color: toneColor } : undefined}>{percent !== null ? formatPercent(percent) : UNKNOWN_PERCENT}</span>
          )}
          {cost !== null ? (
            <>
              {' · '}
              <span style={costLevel ? { color: SESSION_COST_LEVEL_COLOR[costLevel] } : undefined}>{formatCost(cost)}</span>
            </>
          ) : null}
        </>
      )}
      titleAction={<WorkStatusWarmingToggle sessionId={sessionId} directory={directory} />}
      collapsedContent={reading}
    >
      {reading}
      {composition ? <ContextSizes composition={composition} /> : null}
      {failed ? (
        <div className="flex items-end justify-between gap-2 pe-1.5">
          <WorkStatusNote>{t('contextComposition.failed')}</WorkStatusNote>
          <span className="mb-1 shrink-0"><WorkStatusRowAction onClick={retry}>{t('contextPanel.preview.actions.retry')}</WorkStatusRowAction></span>
        </div>
      ) : null}
    </WorkStatusCollapsibleSection>
  );
};
