import React from 'react';
import { DEFAULT_CONTEXT_LIMIT, fillTowardTrim } from '@/components/chat/work-status/contextUsage';
import { Icon } from '@/components/icon/Icon';
import { ContextRing } from '@/components/layout/ContextRailUsage';
import { SessionProjectIcon } from '@/components/layout/SessionProjectIcon';
import { SessionActivityIndicator } from '@/components/session/SessionActivityIndicator';
import { DiffCount } from '@/components/ui/diff-count';
import type { HomeEntry } from '@/lib/home/homeSections';
import type { homeTaskOf, HomeTotals } from '@/lib/home/homeTask';
import { useMagicContextTrimLimit } from '@/hooks/useMagicContext';
import { useI18n, type I18nKey } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { resolveUsageTone } from '@/lib/quota';
import { findSessionModelKey, limitsForAnsweringModel } from '@/lib/routing/contextWindowLimits';
import { cn } from '@/lib/utils';
import { useConfigStore } from '@/stores/useConfigStore';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionLiveWorkStore } from '@/sync/session-live-work';
import { HomeSessionTime } from './HomeSessionTime';
import { asSentence } from './useHomeCardText';

const PULL_REQUEST_KEY = {
  checks: 'overview.reason.checks',
  conflict: 'overview.reason.conflict',
} satisfies Record<NonNullable<HomeEntry['pullRequest']>, I18nKey>;

const STATE_KEY = {
  asks: 'overview.section.waiting',
  failed: 'home.card.failed',
  stopped: 'home.card.stopped',
} satisfies Partial<Record<HomeEntry['look'], I18nKey>>;

const TONE_COLOR = { safe: 'currentColor', warn: 'var(--status-warning)', critical: 'var(--status-error)' } as const;

export const PullRequestMark: React.FC<{ state: NonNullable<HomeEntry['pullRequest']> }> = ({ state }) => {
  const { t, locale } = useI18n();
  return <span className="text-status-error">{asSentence(t(PULL_REQUEST_KEY[state]), locale)}</span>;
};

type HomeTask = ReturnType<typeof homeTaskOf>;

export const TaskSegments: React.FC<{ task: HomeTask }> = ({ task }) => (
  <span className="home-steps" aria-hidden="true">
    {task?.kind === 'step' ? task.steps.map((state, index) => <span key={index} data-step={state} />) : null}
  </span>
);

export const TaskLine: React.FC<{ task: NonNullable<HomeTask>; className?: string }> = ({ task, className }) => {
  const { t } = useI18n();
  return (
    <span className={cn('flex min-w-0 items-baseline gap-2 typography-ui-label', className)}>
      <span className={task.kind === 'asked' ? 'shrink-0 font-medium text-primary' : 'shrink-0 tabular-nums text-muted-foreground'}>
        {task.kind === 'step' ? `${task.position}/${task.steps.length}` : t('home.card.you')}
      </span>
      <span dir="auto" title={task.text} className="min-w-0 truncate oc-ui-start-align text-foreground">{task.text}</span>
    </span>
  );
};

export const StepLine: React.FC<{ card: HomeEntry; text: string; className?: string }> = ({ card, text, className }) => {
  const [shown, setShown] = React.useState<{ text: string; before: string | null; turn: number }>({ text, before: null, turn: 0 });
  if (shown.text !== text) setShown({ text, before: shown.text, turn: shown.turn + 1 });
  return (
    <span className={cn('flex min-w-0 items-center gap-2 typography-ui-label text-muted-foreground', className)}>
      <span className="inline-flex w-4 shrink-0 justify-center"><SessionActivityIndicator state={card.activity ?? 'running'} /></span>
      <span className="home-step">
        {shown.before === null ? null : <span key={`out-${shown.turn}`} aria-hidden="true" className="home-step-out">{shown.before}</span>}
        <span key={shown.turn} dir="auto" className={shown.turn > 0 ? 'home-step-in' : undefined}>{shown.text}</span>
      </span>
    </span>
  );
};

const ContextMeter: React.FC<{ session: Session }> = ({ session }) => {
  const { t } = useI18n();
  const reading = useSessionLiveWorkStore((state) => state.context.get(session.id));
  const providers = useConfigStore((state) => state.providers);
  const trimLimit = useMagicContextTrimLimit(session.id, resolveGlobalSessionDirectory(session) ?? session.directory);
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

export const CardHead: React.FC<{ session: Session; place: string; title?: React.ReactNode; children?: React.ReactNode }> = ({ session, place, title, children }) => {
  const { t } = useI18n();
  return (
    <span className="home-card-head">
      <SessionProjectIcon directory={resolveGlobalSessionDirectory(session) ?? session.directory} projectID={session.projectID} className="size-4 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col">
        {title ?? <span dir="auto" className="truncate oc-ui-start-align typography-ui-label font-medium text-foreground">{session.title || t('sessions.sidebar.session.untitled')}</span>}
        <bdi className="truncate typography-micro text-muted-foreground">{place}</bdi>
      </span>
      <ContextMeter session={session} />
      {children}
    </span>
  );
};

export const CardFoot: React.FC<{ card: HomeEntry; totals: HomeTotals | null | undefined; showSteps?: boolean }> = ({ card: { session, look, pullRequest }, totals, showSteps = false }) => {
  const { t } = useI18n();
  const state = look === 'running' || look === 'waiting' ? null : t(STATE_KEY[look]);
  return (
    <span className="home-card-foot typography-micro" data-home-look={look}>
      <span className="me-auto flex min-w-0 items-baseline gap-1 truncate">
        <span className="home-card-state">
          {state ? <>{state} </> : null}
          <HomeSessionTime session={session} running={look === 'running'} />
        </span>
        {pullRequest ? <span className="truncate">{' · '}<PullRequestMark state={pullRequest} /></span> : null}
      </span>
      {totals && showSteps && totals.steps > 0 ? <span>{t(totals.steps === 1 ? 'chat.activityGroup.step' : 'chat.activityGroup.steps', { count: totals.steps })}</span> : null}
      {totals && totals.files > 0 ? <span>{t(totals.files === 1 ? 'multirun.overview.card.filesSingle' : 'multirun.overview.card.filesPlural', { count: totals.files })}</span> : null}
      {totals ? <DiffCount added={totals.additions} removed={totals.deletions} hideZero={totals.additions + totals.deletions === 0} /> : null}
    </span>
  );
};

export const QuestionMark: React.FC = () => <Icon name="question" className="mt-0.5 size-4 shrink-0 text-status-warning" />;
