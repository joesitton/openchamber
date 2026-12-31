import React from 'react';
import { flushSync } from 'react-dom';
import { TodoMark } from '@/components/chat/TodoMark';
import { Icon } from '@/components/icon/Icon';
import { useI18n } from '@/lib/i18n';
import type { TodoItem } from '@/lib/opencode/tools';
import type { SessionPlan } from '@/lib/sessionCard/plan';
import type { LiveTool } from '@/sync/session-live-work';
import { SessionCardSteps } from './SessionCard';
import { useScrollShadow } from '@/components/ui/useScrollShadow';
import { useCurrentTaskInView } from '@/hooks/useCurrentTaskInView';
import { centerSessionPlan, unfoldSessionPlan } from './sessionPlanMotion';

type Phase = 'closed' | 'open' | 'closing';

const TODO_STATUS = { done: 'completed', current: 'in_progress', todo: 'pending' } satisfies Record<SessionPlan['steps'][number], TodoItem['status']>;

const SessionCardTimeline: React.FC<{ plan: SessionPlan; isOpen: boolean; onClose: (event: React.SyntheticEvent) => void }> = ({ plan, isOpen, onClose }) => {
  const timelineRef = React.useRef<HTMLSpanElement>(null);
  useScrollShadow(timelineRef);
  useCurrentTaskInView(timelineRef, isOpen, plan.position);
  return (
    <span ref={timelineRef} className="session-card-timeline" inert={!isOpen} onClick={onClose}>
      <span role="list" className="session-card-timeline-list todo-rail">
        {plan.texts.map((text, index) => (
          <span key={index} role="listitem" data-plan-item={plan.steps[index]} data-todo={TODO_STATUS[plan.steps[index]]} className="session-card-timeline-row">
            <TodoMark status={TODO_STATUS[plan.steps[index]]} />
            <span data-plan-text dir="auto" title={text} className="min-w-0 truncate oc-ui-start-align"><span className="session-card-timeline-text">{text}</span></span>
          </span>
        ))}
      </span>
    </span>
  );
};

export const SessionCardBody: React.FC<{
  asked?: string;
  plan: SessionPlan | null;
  steps?: readonly LiveTool[];
  reply?: string;
  children?: React.ReactNode;
}> = ({ asked, plan, steps = [], reply, children }) => {
  const { t } = useI18n();
  const [phase, setPhase] = React.useState<Phase>('closed');
  const bodyRef = React.useRef<HTMLSpanElement>(null);
  const motionRef = React.useRef<{ moves: Animation[]; opens: boolean }>({ moves: [], opens: false });
  if (!plan && phase !== 'closed') setPhase('closed');

  const toggle = (event: React.SyntheticEvent) => {
    event.stopPropagation();
    const body = bodyRef.current;
    if (!body) return;
    const opens = phase !== 'open';
    const motion = motionRef.current;
    if (motion.moves.some((move) => move.playState === 'running')) {
      motion.opens = opens;
      for (const move of motion.moves) move.reverse();
      setPhase(opens ? 'open' : 'closing');
      return;
    }
    const timeline = body.querySelector<HTMLElement>('.session-card-timeline');
    if (opens && timeline) centerSessionPlan(timeline, 'instant');
    const next = { moves: unfoldSessionPlan(body, opens), opens };
    motionRef.current = next;
    setPhase(opens ? 'open' : next.moves.length > 0 ? 'closing' : 'closed');
    Promise.all(next.moves.map((move) => move.finished)).then(() => {
      if (!next.opens) flushSync(() => setPhase((now) => (now === 'closing' ? 'closed' : now)));
      for (const move of next.moves) move.cancel();
      next.moves = [];
    }, () => undefined);
  };

  const scrollOpenPlan = (event: React.KeyboardEvent) => {
    if (phase !== 'open' || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    event.preventDefault();
    event.stopPropagation();
    const timeline = bodyRef.current?.querySelector('.session-card-timeline');
    const row = timeline?.querySelector('.session-card-timeline-row');
    timeline?.scrollBy({ top: (row?.getBoundingClientRect().height ?? 0) * (event.key === 'ArrowDown' ? 1 : -1) });
  };

  return (
    <span ref={bodyRef} className="session-card-body typography-ui-label" data-plan={plan ? phase : undefined} onKeyDown={scrollOpenPlan}>
      <span className="session-card-now" onClick={phase === 'open' ? toggle : undefined}>
        {plan ? <span dir="auto" title={plan.text} className="session-card-task oc-ui-start-align">{plan.text}</span> : null}
        {asked ? <span dir="auto" title={asked} className="session-card-prompt">{asked}</span> : null}
        {reply ? <span dir="auto" className="session-card-reply oc-ui-start-align">{reply}</span> : null}
        {children}
        <SessionCardSteps steps={steps} />
      </span>
      {plan ? (
        <>
          <SessionCardTimeline plan={plan} isOpen={phase === 'open'} onClose={toggle} />
          <button
            type="button"
            aria-expanded={phase === 'open'}
            aria-label={t('home.card.plan', { position: plan.position, total: plan.steps.length })}
            onClick={toggle}
            className="session-card-plan-toggle typography-micro"
          >
            {plan.position}/{plan.steps.length}
            <Icon name="arrow-down-s" className="size-3" />
          </button>
        </>
      ) : null}
    </span>
  );
};
