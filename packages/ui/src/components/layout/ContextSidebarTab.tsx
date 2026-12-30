import React from 'react';

import { computeContextUsage, computeLastReplyCacheHit, computeSessionTokenTotals, contextEpoch, contextFillVersion, usageToneColor } from '@/components/chat/work-status/contextUsage';
import { Icon } from '@/components/icon/Icon';
import { Button } from '@/components/ui/button';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useContextWindowLimits } from '@/hooks/useContextWindowLimits';
import { useMagicContext } from '@/hooks/useMagicContext';
import { useSessionContextReport } from '@/hooks/useSessionContextReport';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { formatCompactNumber } from '@/lib/numberFormat';
import type { Message } from '@/lib/opencode/model';
import { findSessionModelKey } from '@/lib/routing/contextWindowLimits';
import { formatDateTimeForPreference } from '@/lib/timeFormat';
import { cn } from '@/lib/utils';
import { useConfigStore } from '@/stores/useConfigStore';
import { useUIStore } from '@/stores/useUIStore';
import { messagesBefore } from '@/sync/message-ordering';
import { isUnechoedOptimistic } from '@/sync/optimistic';
import { resolveSessionRevertMessageID } from '@/sync/session-revert-resolver';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useDirectorySync, useSession, useSessionMessagesSelector } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { ContextContents, ContextRail, ContextRequests } from './ContextContents';
import { ContextPanelHeaderToolbar } from './contextPanelHeaderSlot';
import { useInContextPanelHeader } from './contextPanelHeaderSlotContext';
import { ContextRawMessages } from './ContextRawMessages';
import { compactsAutomatically, composeContext } from './contextComposition';
import { formatNumber } from './contextFormat';
import { ContextReveal } from './ContextReveal';
import { ContextTrims } from './ContextTrims';

const UNKNOWN = '—';

const readContext = (messages: Message[], revertMessageID: string | undefined) => {
  const replies = messages.filter((message) => message.role === 'assistant');
  const answer = replies[replies.length - 1];
  const shown = messagesBefore(messages, revertMessageID);
  return {
    version: contextFillVersion(messages),
    epoch: contextEpoch(messages),
    sending: messages.some(isUnechoedOptimistic),
    cacheHit: computeLastReplyCacheHit(messages),
    messages: shown.length,
    user: shown.filter((message) => message.role === 'user').length,
    assistant: shown.filter((message) => message.role === 'assistant').length,
    providerID: answer?.providerID ?? '',
    modelID: answer?.modelID ?? '',
    loadedCost: replies.reduce((sum, message) => sum + (message.cost ?? 0), 0),
  };
};

type Reading = ReturnType<typeof readContext>;
const isSameReading = (a: Reading, b: Reading) => (Object.keys(a) as Array<keyof Reading>).every((key) => a[key] === b[key]);

const Fold: React.FC<{ title: string; children: () => React.ReactNode }> = ({ title, children }) => {
  const [open, setOpen] = React.useState(false);
  const bodyId = React.useId();
  return (
    <section className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
        className="oc-control-focus oc-tile oc-tile-hover flex h-8 w-full items-center justify-between gap-2 rounded-xl px-3 typography-ui-label text-foreground"
      >
        <span>{title}</span>
        <Icon name="arrow-right-s" className={cn('size-4 text-muted-foreground oc-chevron-turn', open && 'rotate-90 rtl:-rotate-90')} />
      </button>
      <ContextReveal open={open} id={bodyId}>{children()}</ContextReveal>
    </section>
  );
};

const SessionTotals: React.FC<{ reading: Reading; sessionId: string; directory: string | undefined }> = ({ reading, sessionId, directory }) => {
  const { t } = useI18n();
  const session = useSession(sessionId, directory) ?? null;
  const timeFormatPreference = useUIStore((state) => state.timeFormatPreference);
  const providers = useConfigStore((state) => state.providers);
  const totals = computeSessionTokenTotals(session);
  const count = (value: number | undefined) => (value === undefined ? UNKNOWN : formatNumber(value));
  const figures = [
    [t('contextSidebar.tokens.input'), count(totals?.prompt)],
    [t('contextSidebar.tokens.output'), count(totals?.output)],
    [t('contextSidebar.tokens.reasoning'), count(totals?.reasoning)],
    [t('contextSidebar.tokens.cacheRead'), count(totals?.cacheRead)],
    [t('contextSidebar.tokens.cacheWrite'), count(totals?.cacheWrite)],
    [t('contextSidebar.tokens.cacheHit'), totals?.cacheHitPercent == null ? UNKNOWN : `${totals.cacheHitPercent.toFixed(1)}%`],
    [t('contextSidebar.stats.messages'), count(reading.messages)],
    [t('contextSidebar.stats.user'), count(reading.user)],
    [t('contextSidebar.stats.assistant'), count(reading.assistant)],
  ];
  const provider = providers.find((entry) => entry.id === reading.providerID);
  const model = provider?.models?.find((entry) => entry.id === reading.modelID);
  const about = [
    [provider?.name || reading.providerID, model?.name || reading.modelID].filter(Boolean).join(' / '),
    session?.time?.created
      ? formatDateTimeForPreference(session.time.created, timeFormatPreference, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
      : '',
  ].filter(Boolean).join(' · ');
  return (
    <div className="px-3 pb-2 pt-2.5">
      <dl className="grid grid-cols-3 gap-x-4 gap-y-2.5">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="typography-micro text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 typography-ui-label tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      {about ? <p className="mt-2.5 typography-micro text-muted-foreground">{about}</p> : null}
    </div>
  );
};

const ContextOverview: React.FC<{ sessionId: string; directory: string | undefined; visible: boolean; scrollElement: HTMLElement | null; contentElement: HTMLElement | null }> = ({ sessionId, directory, visible, scrollElement, contentElement }) => {
  const { t } = useI18n();
  const { context: contextLimit } = useContextWindowLimits(sessionId, directory);
  const selectUsage = React.useCallback((messages: Message[]) => computeContextUsage(messages, contextLimit), [contextLimit]);
  const usage = useSessionMessagesSelector(sessionId, directory, selectUsage, (a, b) => (
    a === b || (a !== null && b !== null && a.state === b.state && a.limit === b.limit
      && (a.state === 'compacted' || (b.state === 'measured' && a.totalTokens === b.totalTokens)))
  ));
  const session = useSession(sessionId, directory);
  const selectReading = React.useCallback(
    (messages: Message[], state: State) => readContext(messages, resolveSessionRevertMessageID(state.session, sessionId)),
    [sessionId],
  );
  const reading = useSessionMessagesSelector(sessionId, directory, selectReading, isSameReading);
  const sessionCost = session?.cost;
  const cost = typeof sessionCost === 'number' && Number.isFinite(sessionCost) ? sessionCost : reading.loadedCost;
  const { report, failed, retry } = useSessionContextReport({ sessionId, directory: directory ?? null, version: reading.version, epoch: reading.epoch, sending: reading.sending, visible });
  const composition = React.useMemo(() => (report ? composeContext(report) : null), [report]);

  const measured = usage?.state === 'measured' ? usage : null;
  const sessionModelKey = findSessionModelKey(session);
  const sameModel = measured !== null || sessionModelKey === null || sessionModelKey === report?.modelKey;
  const autoCompacts = useDirectorySync(compactsAutomatically, directory);
  const trigger = sameModel && autoCompacts ? report?.compactionTrigger ?? null : null;
  const { context: magicContext, failed: trimsFailed } = useMagicContext(sessionId, directory, report);
  const trimLimit = sameModel ? magicContext?.limit ?? null : null;
  const trimLeft = trimLimit !== null && measured ? trimLimit - measured.totalTokens : 0;
  const ticks = [
    { at: trigger, label: t('contextComposition.compactionTick', { tokens: formatCompactNumber(trigger ?? 0) }), color: 'var(--muted-foreground)' },
    { at: trimLimit, label: t('contextComposition.trims.limit', { tokens: formatCompactNumber(trimLimit ?? 0) }), color: 'var(--status-warning)' },
  ].flatMap(({ at, label, color }) => (at !== null && at < contextLimit ? [{ percent: (at / contextLimit) * 100, label, color }] : []));
  const status = usage?.state === 'compacted'
    ? t('contextUsage.compacted.description')
    : reading.cacheHit !== null ? t('chat.workStatus.replyCacheShort', { value: `${reading.cacheHit.toFixed(1)}%` }) : '';
  const usedPercent = measured?.percent ?? (composition && usage ? (composition.total / usage.limit) * 100 : 0);
  const usedLabel = measured ? t('contextSidebar.context.percentUsed', { percent: measured.percent.toFixed(1) }) : t('contextUsage.compacted.description');

  return (
    <>
      <div className="oc-tile rounded-xl px-4 py-3.5">
        <div className="flex items-baseline justify-between gap-3 tabular-nums">
          <span className="typography-ui-header font-semibold text-foreground" style={{ color: measured ? usageToneColor(measured.percent) : undefined }}>{measured ? `${Math.min(999, measured.percent).toFixed(1)}%` : UNKNOWN}</span>
          <span className="typography-ui-label text-muted-foreground">
            {measured ? formatNumber(measured.totalTokens) : UNKNOWN}
            {contextLimit > 0 ? ` / ${formatNumber(contextLimit)}` : ''}
          </span>
        </div>
        <ContextRail
          rows={composition?.rows ?? []}
          total={composition?.total ?? 0}
          usedPercent={usedPercent}
          ticks={ticks}
          label={`${t('contextSidebar.section.context')}: ${usage ? usedLabel : UNKNOWN}`}
        />
        {trimLimit !== null ? (
          <div className="mt-2.5 flex items-center gap-1.5 typography-micro tabular-nums text-muted-foreground">
            <span aria-hidden className="h-2.5 w-[1.5px] shrink-0 rounded-full bg-status-warning" />
            {trimLeft > 0
              ? t('contextComposition.trims.limitLeft', { tokens: formatCompactNumber(trimLimit), left: formatCompactNumber(trimLeft) })
              : t('contextComposition.trims.limit', { tokens: formatCompactNumber(trimLimit) })}
          </div>
        ) : null}
        <div className="mt-2.5 flex justify-between gap-3 typography-micro tabular-nums text-muted-foreground">
          <span>{status}</span>
          <span className="shrink-0">{t('contextUsage.tooltip.cost', { cost: formatMoney(cost) })}</span>
        </div>
      </div>

      {failed ? (
        <div className="mt-3 flex items-center justify-between gap-3 typography-micro text-muted-foreground" role="status">
          <span className="flex min-w-0 items-start gap-1.5">
            <Icon name="alert" className="mt-px size-3.5 shrink-0 text-status-warning" />
            {t('contextComposition.failed')}
          </span>
          <Button variant="outline" size="xs" onClick={retry}>{t('contextPanel.preview.actions.retry')}</Button>
        </div>
      ) : null}
      {composition && directory && composition.rows.length > 0 ? <ContextContents composition={composition} sessionId={sessionId} directory={directory} /> : null}
      {trimsFailed ? (
        <p role="status" className="mt-5 flex items-start gap-1.5 typography-micro text-muted-foreground">
          <Icon name="alert" className="mt-px size-3.5 shrink-0 text-status-warning" />
          {t('contextComposition.trims.failed')}
        </p>
      ) : null}
      {report && magicContext && directory ? <ContextTrims report={report} context={magicContext} sessionId={sessionId} directory={directory} /> : null}
      {report ? <ContextRequests requests={report.requests} numbered={report.allRequests} limit={contextLimit} /> : null}

      <div className="h-3" />
      <Fold title={t('contextSidebar.section.sessionTotals')}>
        {() => <SessionTotals reading={reading} sessionId={sessionId} directory={directory} />}
      </Fold>
      <Fold title={t('contextSidebar.section.rawMessages')}>
        {() => <ContextRawMessages sessionId={sessionId} directory={directory} visible={visible} scrollElement={scrollElement} contentElement={contentElement} />}
      </Fold>
    </>
  );
};

export const ContextPanelContent: React.FC<{ visible: boolean }> = ({ visible }) => {
  const { t } = useI18n();
  const inPanelHeader = useInContextPanelHeader();
  const [scrollElement, setScrollElement] = React.useState<HTMLElement | null>(null);
  const [contentElement, setContentElement] = React.useState<HTMLElement | null>(null);
  const sessionId = useSessionUIStore((state) => state.currentSessionId);
  const directory = useSessionUIStore((state) => state.currentSessionDirectory) ?? undefined;
  const title = useSession(sessionId ?? '', directory)?.title || t('contextSidebar.session.untitled');

  if (!sessionId) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center typography-ui-label text-muted-foreground">
        {t('contextSidebar.empty.openSession')}
      </div>
    );
  }

  return (
    <ScrollableOverlay ref={setScrollElement} outerClassName="h-full" className="bg-background">
      {inPanelHeader ? (
        <ContextPanelHeaderToolbar>
          <div className="flex min-w-0 flex-1 items-center ps-1.5 pe-1">
            <span dir="auto" className="truncate typography-ui-label text-foreground" title={title}>{title}</span>
          </div>
        </ContextPanelHeaderToolbar>
      ) : null}
      <div ref={setContentElement} className="mx-auto w-full max-w-[52rem] px-5 py-6">
        {inPanelHeader ? null : (
          <h2 dir="auto" className="mb-4 truncate typography-ui-header font-semibold text-foreground oc-ui-start-align">{title}</h2>
        )}
        <ContextOverview key={`${directory}\0${sessionId}`} sessionId={sessionId} directory={directory} visible={visible} scrollElement={scrollElement} contentElement={contentElement} />
      </div>
    </ScrollableOverlay>
  );
};
