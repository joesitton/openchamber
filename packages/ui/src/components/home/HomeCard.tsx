import React from 'react';
import { SessionCardBody, SessionCardFoot, SessionCardHead, SessionCardPlanLine, SessionCardQuestion } from '@/components/session-card/SessionCard';
import { SessionCardSkeleton } from '@/components/session-card/SessionCardSkeleton';
import { useSessionCard } from '@/components/session-card/useSessionCard';
import type { HomeEntry } from '@/lib/home/homeSections';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import type { SessionWords } from '@/lib/sessionCard/words';
import { homeFlowKey } from './homeFlowKey';
import { homeMorphStyle } from './homeMorph';

export type HomeCardFacts = { card: HomeEntry; place: string; asked: string | null; words: SessionWords | undefined; hasFailedRead?: boolean };
export type HomeItemProps = { lit: boolean; onOpen: (session: Session) => void };

export const HomeCard: React.FC<HomeCardFacts & HomeItemProps> = ({ card: { session, state, pull }, place, asked, words, hasFailedRead = false, lit, onOpen }) => {
  const { t } = useI18n();
  const { plan, steps, reply, question } = useSessionCard({ session, state, words, asked });
  const pending = hasFailedRead
    ? <span role="status" className="text-muted-foreground">{t('header.sessionTabs.peek.loadFailed')}</span>
    : <SessionCardSkeleton />;
  return (
    <button
      type="button"
      data-home-item="card"
      data-home-id={session.id}
      {...homeFlowKey(session.id)}
      data-card-look={state.look}
      data-lit={lit || undefined}
      onClick={() => onOpen(session)}
      style={homeMorphStyle(session.id)}
      className="session-card home-card oc-control-focus app-region-no-drag text-start outline-none"
    >
      <SessionCardHead session={session} subtitle={place} />
      <SessionCardPlanLine plan={plan} />
      {words
        ? <SessionCardBody asked={words.asked} plan={plan} steps={question ? undefined : steps} reply={question ? undefined : reply} />
        : <SessionCardBody plan={null}>{pending}</SessionCardBody>}
      {question ? <SessionCardQuestion text={question} /> : null}
      <SessionCardFoot session={session} state={state} pull={pull} totals={words?.totals} />
    </button>
  );
};
