import React from 'react';
import type { Session } from '@/lib/opencode/model';
import { CardFoot, CardHead, StepLine, TaskLine, TaskSegments } from './HomeCardParts';
import { homeFlowKey } from './homeFlowKey';
import { homeMorphStyle } from './homeMorph';
import { useHomeCardText, useHomeStep, type HomeCardFacts } from './useHomeCardText';

export type HomeItemProps = { lit: boolean; onOpen: (session: Session) => void };

export const HomeCard: React.FC<HomeCardFacts & HomeItemProps> = ({ lit, onOpen, ...facts }) => {
  const { card, place, words } = facts;
  const { session, look } = card;
  const { works, task, question, said } = useHomeCardText(facts);
  const step = useHomeStep(card);
  return (
    <button
      type="button"
      data-home-item="card"
      data-home-id={session.id}
      {...homeFlowKey(session.id)}
      data-home-look={look}
      data-lit={lit || undefined}
      onClick={() => onOpen(session)}
      style={homeMorphStyle(session.id)}
      className="home-card oc-control-focus app-region-no-drag text-start outline-none"
    >
      <CardHead session={session} place={place} />
      <TaskSegments task={task} />
      <span className="home-card-body">
        {works && task ? <TaskLine task={task} /> : (
          <span dir="auto" className={works ? 'truncate oc-ui-start-align typography-ui-label' : 'line-clamp-2 oc-ui-start-align typography-ui-label [overflow-wrap:anywhere]'}>{question ?? said}</span>
        )}
        {step ? <StepLine card={card} text={step} /> : null}
      </span>
      <CardFoot card={card} totals={words?.totals} />
    </button>
  );
};
