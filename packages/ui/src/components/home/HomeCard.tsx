import React from 'react';
import { useLoadSessionTodos } from '@/components/chat/work-status/useLoadSessionTodos';
import { toolDisplayName } from '@/components/chat/message/parts/toolRow/toolDescriptions';
import { Icon } from '@/components/icon/Icon';
import { SessionProjectIcon } from '@/components/layout/SessionProjectIcon';
import { ACTIVITY_KEY } from '@/components/overview/overviewActivityLabels';
import { useAskedText } from '@/components/overview/useOverviewData';
import type { OverviewAsk } from '@/components/overview/useSessionSignals';
import { SessionActivityIndicator } from '@/components/session/SessionActivityIndicator';
import type { HomeEntry } from '@/lib/home/homeSections';
import { homeTaskOf, type HomeWords } from '@/lib/home/homeTask';
import { useI18n, type I18nKey } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { getCurrentSessionAssist } from '@/lib/sessionAssistMetadata';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionTodos } from '@/stores/useSessionTodosStore';
import { currentLiveTool, useSessionLiveWorkStore } from '@/sync/session-live-work';
import { HomeSessionTime } from './HomeSessionTime';

const PULL_REQUEST_KEY = {
  checks: 'overview.reason.checks',
  conflict: 'overview.reason.conflict',
} satisfies Record<NonNullable<HomeEntry['pullRequest']>, I18nKey>;

const asSentence = (text: string, locale: string): string => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

export const PullRequestMark: React.FC<{ state: NonNullable<HomeEntry['pullRequest']> }> = ({ state }) => {
  const { t, locale } = useI18n();
  return <span className="text-status-error">{asSentence(t(PULL_REQUEST_KEY[state]), locale)}</span>;
};

/** What the session does right now, in the words of its footer. */
const useStepText = ({ session, look, activity }: HomeEntry): string => {
  const { t, locale } = useI18n();
  const tool = useSessionLiveWorkStore((state) => (look === 'running' ? currentLiveTool(state.tools.get(session.id)) : undefined));
  if (look === 'asks') return t('home.card.asks');
  if (look === 'failed') return t('home.card.failed');
  if (look === 'stopped') return t('home.card.stopped');
  if (look === 'waiting' && activity) return activity === 'subagent' ? t('home.waiting.subagent') : asSentence(t(ACTIVITY_KEY[activity]), locale);
  if (!tool) return t('overview.section.running');
  const file = tool.path?.split(/[\\/]/).at(-1);
  return file ? `${toolDisplayName(tool.name, t)} · ${file}` : toolDisplayName(tool.name, t);
};

/** The old step leaves upwards while the new one comes in from below. Only the newest change plays. */
const RollingStep: React.FC<{ text: string }> = ({ text }) => {
  const [shown, setShown] = React.useState<{ text: string; before: string | null; turn: number }>({ text, before: null, turn: 0 });
  if (shown.text !== text) setShown({ text, before: shown.text, turn: shown.turn + 1 });
  return (
    <span className="home-step">
      {shown.before === null ? null : <span key={`out-${shown.turn}`} aria-hidden="true" className="home-step-out">{shown.before}</span>}
      <span key={shown.turn} className={shown.turn > 0 ? 'home-step-in' : undefined}>{shown.text}</span>
    </span>
  );
};

const StepMark: React.FC<{ card: HomeEntry }> = ({ card: { look, activity } }) => {
  if (look === 'asks') return <Icon name="question" className="size-3.5" />;
  if (look === 'failed') return <SessionActivityIndicator state="failed" />;
  if (look === 'stopped') return <Icon name="check" className="size-3.5" />;
  return <SessionActivityIndicator state={activity ?? 'running'} />;
};

export type HomeItemProps = { lit: boolean; onOpen: (session: Session) => void };

type HomeCardProps = HomeItemProps & { card: HomeEntry; place: string; ask: OverviewAsk | undefined; words: HomeWords | undefined };

export const HomeCard: React.FC<HomeCardProps> = ({ card, place, ask, words, lit, onOpen }) => {
  const { t, locale } = useI18n();
  const askedText = useAskedText();
  const { session, look, pullRequest } = card;
  const directory = resolveGlobalSessionDirectory(session) ?? session.directory;
  const works = look === 'running' || look === 'waiting';
  useLoadSessionTodos(session.id, directory, works || look === 'asks');
  const todos = useSessionTodos(session.id);
  const task = works || look === 'asks' ? homeTaskOf(todos, words?.asked ?? '') : null;
  const step = useStepText(card);

  const said = words?.said ?? '';
  const text = look === 'asks'
    ? (ask && askedText(ask)) || getCurrentSessionAssist(session)?.quote || said || asSentence(t('overview.reason.question'), locale)
    : look === 'failed'
      ? said || asSentence(t('overview.reason.error'), locale)
      : task?.text ?? said;
  const label = look === 'asks' || !task ? null : task.kind === 'step' ? `${task.position}/${task.steps.length}` : t('home.card.you');

  return (
    <button
      type="button"
      data-home-item="card"
      data-home-id={session.id}
      data-home-look={look}
      data-lit={lit || undefined}
      onClick={() => onOpen(session)}
      className="home-card oc-control-focus app-region-no-drag text-start outline-none"
    >
      <span className="home-card-head">
        <SessionProjectIcon directory={directory} projectID={session.projectID} className="size-4 shrink-0" />
        <span className="sr-only">{place}</span>
        <span dir="auto" className="min-w-0 flex-1 truncate oc-ui-start-align typography-ui-label font-medium text-foreground">
          {session.title || t('sessions.sidebar.session.untitled')}
        </span>
        <span className="shrink-0 typography-micro tabular-nums text-muted-foreground"><HomeSessionTime session={session} running={look === 'running'} /></span>
      </span>
      <span dir="auto" className="home-card-text oc-ui-start-align typography-ui-label">
        {pullRequest ? <><PullRequestMark state={pullRequest} />{' · '}</> : null}
        {label ? <span className={task?.kind === 'asked' ? 'me-1.5 font-medium text-primary' : 'me-1.5 tabular-nums text-muted-foreground'}>{label}</span> : null}
        {text}
      </span>
      <span className="home-card-steps" aria-hidden="true">
        {task?.kind === 'step' ? task.steps.map((state, index) => <span key={index} data-step={state} />) : null}
      </span>
      <span className="home-card-foot typography-micro">
        <span className="inline-flex w-4 shrink-0 justify-center"><StepMark card={card} /></span>
        <RollingStep text={step} />
      </span>
    </button>
  );
};
