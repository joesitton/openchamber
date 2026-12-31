import React from 'react';
import { toolDisplayName } from '@/components/chat/message/parts/toolRow/toolDescriptions';
import { DEFAULT_CONTEXT_LIMIT, fillTowardTrim } from '@/components/chat/work-status/contextUsage';
import { Icon } from '@/components/icon/Icon';
import type { IconName } from '@/components/icon/icons';
import { ContextRing } from '@/components/layout/ContextRailUsage';
import { SessionProjectIcon } from '@/components/layout/SessionProjectIcon';
import { PendingRequestIcon } from '@/components/session/PendingRequestIcon';
import { SessionActivityIndicator } from '@/components/session/SessionActivityIndicator';
import { RowMarkTooltip } from '@/components/session/sidebar/sessions/RowMarkTooltip';
import { DiffCount } from '@/components/ui/diff-count';
import { useMagicContextTrimLimit } from '@/hooks/useMagicContext';
import { useI18n, type I18nKey } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { resolveUsageTone } from '@/lib/quota';
import { findSessionModelKey, limitsForAnsweringModel } from '@/lib/routing/contextWindowLimits';
import type { SessionPlan } from '@/lib/sessionCard/plan';
import type { SessionCardPull, SessionCardPullMark } from '@/lib/sessionCard/pull';
import type { SessionCardState } from '@/lib/sessionCard/state';
import type { SessionTotals } from '@/lib/sessionCard/words';
import { changeRequestCopy } from '@/lib/source-control/changeRequestCopy';
import { formatChangeRequestReference } from '@/lib/source-control/providers/terminology';
import { useRepositoryUrlMatcher } from '@/lib/source-control/repositoryUrlMatcher';
import { cn } from '@/lib/utils';
import { useConfigStore } from '@/stores/useConfigStore';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionLiveWorkStore, type LiveTool } from '@/sync/session-live-work';
import { SessionCardTime } from './SessionCardTime';
import '@/styles/session-card.css';

const STATE_KEY = {
  asks: 'overview.section.waiting',
  running: 'home.card.working',
  waiting: 'home.card.waiting',
  stopped: 'home.card.stopped',
  failed: 'home.card.failed',
} satisfies Record<SessionCardState['look'], I18nKey>;

const PULL_MARK = {
  passed: { icon: 'check', color: 'text-status-success', label: 'home.card.pull.passed' },
  running: { icon: 'circle', color: 'text-status-info', label: 'home.card.pull.running' },
  failed: { icon: 'close', color: 'text-status-error', label: 'home.card.pull.failed' },
  conflict: { icon: 'alert', color: 'text-status-warning', label: 'home.card.pull.conflict' },
} satisfies Record<SessionCardPullMark, { icon: IconName; color: string; label: I18nKey }>;

const TONE_COLOR = { safe: 'currentColor', warn: 'var(--status-warning)', critical: 'var(--status-error)' } as const;

const ContextMeter: React.FC<{ session: Session; readsTrimPoint: boolean }> = ({ session, readsTrimPoint }) => {
  const { t } = useI18n();
  const reading = useSessionLiveWorkStore((state) => state.context.get(session.id));
  const providers = useConfigStore((state) => state.providers);
  const trimLimit = useMagicContextTrimLimit(session.id, resolveGlobalSessionDirectory(session) ?? session.directory, readsTrimPoint);
  if (reading?.state !== 'measured') return null;
  const limit = limitsForAnsweringModel(findSessionModelKey(session), providers).context || DEFAULT_CONTEXT_LIMIT;
  const toTrim = fillTowardTrim(reading.tokens, limit, trimLimit);
  const percent = Math.min(999, Math.round(toTrim?.percent ?? (reading.tokens / limit) * 100));
  const windowTone = TONE_COLOR[resolveUsageTone(percent)];
  const trimTone = toTrim?.isOverdue ? TONE_COLOR.warn : TONE_COLOR.safe;
  return (
    <span title={t('contextUsage.aria.label')} className="flex shrink-0 items-center gap-1.5 typography-micro tabular-nums text-muted-foreground">
      <ContextRing percent={percent} arcColor={toTrim ? trimTone : windowTone} className="size-3.5" />
      {percent}%
    </span>
  );
};

export const SessionCardHead: React.FC<{
  session: Session;
  subtitle: string;
  title?: React.ReactNode;
  icon?: React.ReactNode;
  readsTrimPoint?: boolean;
  children?: React.ReactNode;
}> = ({ session, subtitle, title, icon, readsTrimPoint = true, children }) => {
  const { t } = useI18n();
  return (
    <span className="session-card-head">
      {icon ?? <SessionProjectIcon directory={resolveGlobalSessionDirectory(session) ?? session.directory} projectID={session.projectID} className="size-4 shrink-0" />}
      <span className="flex min-w-0 flex-1 flex-col">
        {title ?? <span dir="auto" className="truncate oc-ui-start-align typography-ui-label font-medium text-foreground">{session.title || t('sessions.sidebar.session.untitled')}</span>}
        {subtitle ? <bdi className="session-card-subtitle truncate typography-micro text-muted-foreground">{subtitle}</bdi> : null}
      </span>
      <ContextMeter session={session} readsTrimPoint={readsTrimPoint} />
      {children}
    </span>
  );
};

export const SessionCardPlanLine: React.FC<{ plan: SessionPlan | null }> = ({ plan }) => (
  <span className="session-card-plan" aria-hidden="true">
    {plan?.steps.map((state, index) => <span key={index} data-step={state} />)}
  </span>
);

export const SessionCardTask: React.FC<{ plan: SessionPlan; className?: string }> = ({ plan, className }) => (
  <span className={cn('flex min-w-0 items-baseline gap-2 typography-ui-label', className)}>
    <span dir="auto" title={plan.text} className="min-w-0 flex-1 truncate oc-ui-start-align text-foreground">{plan.text}</span>
    <span className="shrink-0 typography-micro tabular-nums text-muted-foreground">{plan.position}/{plan.steps.length}</span>
  </span>
);

const stepText = ({ name, path, title }: LiveTool, t: ReturnType<typeof useI18n>['t']): string => {
  if (title) return title;
  const file = path?.split(/[\\/]/).at(-1);
  return file ? `${toolDisplayName(name, t)} · ${file}` : toolDisplayName(name, t);
};

export const SessionCardSteps: React.FC<{ steps: readonly LiveTool[]; className?: string }> = ({ steps, className }) => {
  const { t } = useI18n();
  const idsOf = (list: readonly LiveTool[]) => list.map(({ partID }) => partID).join();
  const [shown, setShown] = React.useState<{ steps: readonly LiveTool[]; left: LiveTool | null; turn: number }>({ steps, left: null, turn: 0 });
  if (idsOf(shown.steps) !== idsOf(steps)) {
    const before = shown.steps;
    const movesUp = steps.length > 0 && before.length === steps.length && idsOf(before.slice(1)) === idsOf(steps.slice(0, -1));
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setShown({ steps, left: movesUp && !isStill ? before[0] : null, turn: movesUp ? shown.turn + 1 : shown.turn });
  }
  if (steps.length === 0) return null;
  return (
    <span className={cn('session-card-steps typography-ui-label', className)}>
      <span className="block overflow-hidden">
        <span key={shown.turn} data-moves={shown.turn > 0 || undefined}>
          {shown.left ? <span data-leaves aria-hidden="true" dir="auto" className="truncate oc-ui-start-align">{stepText(shown.left, t)}</span> : null}
          {steps.map((step) => <span key={step.partID} dir="auto" className="block truncate oc-ui-start-align">{stepText(step, t)}</span>)}
        </span>
      </span>
    </span>
  );
};

export const SessionCardQuestion: React.FC<{ text: string; request: SessionCardState['request'] }> = ({ text, request }) => (
  <span className="session-card-question typography-ui-label">
    <span className="flex gap-2">
      <Icon name={request === 'permission' ? 'status-permission' : 'status-question'} className="mt-0.5 size-4 shrink-0 text-status-warning" />
      <span dir="auto" className="session-card-question-text min-w-0 oc-ui-start-align">{text}</span>
    </span>
  </span>
);

const StateIcon: React.FC<{ sessionId: string; state: SessionCardState }> = ({ sessionId, state: { look, request, activity, unread } }) => {
  if (look === 'asks') {
    return <span className="inline-flex shrink-0 text-status-warning"><PendingRequestIcon kind={request === 'permission' ? 'permission' : 'form'} /></span>;
  }
  const settled = look === 'failed' ? 'failed' : unread ? 'unread' : null;
  const shown = activity ?? settled;
  return shown ? <SessionActivityIndicator state={shown} sessionId={sessionId} /> : null;
};

const PullMark: React.FC<{ pull: SessionCardPull }> = ({ pull: { provider, number, mark } }) => {
  const { t } = useI18n();
  const descriptor = useRepositoryUrlMatcher().descriptorOf(provider ?? '');
  const reference = formatChangeRequestReference(descriptor, number);
  const name = `${t(changeRequestCopy('gitView.pullRequest.title', descriptor.terminology.changeRequest))} ${reference}`;
  const look = mark ? PULL_MARK[mark] : null;
  const label = look ? t(look.label, { pull: name }) : name;
  return (
    <RowMarkTooltip label={label}>
      <span role="img" aria-label={label} data-pull-mark={mark ?? 'none'} className="session-card-pull">
        <Icon name="git-pull-request" className="size-3" />
        <bdi>{reference}</bdi>
        {look ? <Icon name={look.icon} className={cn('size-3', look.color)} /> : null}
      </span>
    </RowMarkTooltip>
  );
};

export const SessionCardFoot: React.FC<{
  session: Session;
  state: SessionCardState;
  pull: SessionCardPull | null;
  totals: SessionTotals | null | undefined;
  showsSteps?: boolean;
  onOpenFiles?: () => void;
  children?: React.ReactNode;
}> = ({ session, state, pull, totals, showsSteps = false, onOpenFiles, children }) => {
  const { t } = useI18n();
  const files = totals && totals.files > 0 ? t(totals.files === 1 ? 'multirun.overview.card.filesSingle' : 'multirun.overview.card.filesPlural', { count: totals.files }) : null;
  return (
    <span className="session-card-foot typography-micro">
      <span className="me-auto flex min-w-0 items-center gap-1.5">
        <span aria-hidden="true" className="inline-flex shrink-0 empty:hidden"><StateIcon sessionId={session.id} state={state} /></span>
        <span className="min-w-0 truncate">
          <span className="session-card-state" data-card-look={state.look} data-unread={state.unread || undefined}>{t(STATE_KEY[state.look])}</span>
          {' · '}
          <span className="session-card-time"><SessionCardTime session={session} look={state.look} /></span>
        </span>
      </span>
      {pull ? <PullMark pull={pull} /> : null}
      {totals && showsSteps && totals.steps > 0 ? <span className="session-card-step-count">{t(totals.steps === 1 ? 'chat.activityGroup.step' : 'chat.activityGroup.steps', { count: totals.steps })}</span> : null}
      {files && onOpenFiles ? <button type="button" onClick={onOpenFiles} className="session-card-files cursor-pointer rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]">{files}</button> : null}
      {files && !onOpenFiles ? <span className="session-card-files">{files}</span> : null}
      {totals ? <DiffCount added={totals.additions} removed={totals.deletions} hideZero={totals.additions + totals.deletions === 0} /> : null}
      {children}
    </span>
  );
};
