import React from 'react';
import { SessionCardFoot, SessionCardHead, SessionCardPlanLine, SessionCardQuestion } from '@/components/session-card/SessionCard';
import { SessionCardBody } from '@/components/session-card/SessionCardBody';
import { SessionCardSkeleton } from '@/components/session-card/SessionCardSkeleton';
import { useSessionCard } from '@/components/session-card/useSessionCard';
import type { HomeEntry } from '@/lib/home/homeSections';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import type { SessionWords } from '@/lib/sessionCard/words';
import { isClickBesideControls } from './homeCardClick';
import { HomeCardTitle } from './HomeCardTitle';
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
  const title = session.title || t('sessions.sidebar.session.untitled');
  return (
    <article
      aria-label={title}
      data-home-id={session.id}
      {...homeFlowKey(session.id)}
      data-card-look={state.look}
      data-lit={lit || undefined}
      onClick={(event) => { if (isClickBesideControls(event)) onOpen(session); }}
      style={homeMorphStyle(session.id)}
      className="session-card home-card app-region-no-drag cursor-pointer text-start"
    >
      <SessionCardHead session={session} subtitle={place} title={<HomeCardTitle session={session} title={title} onOpen={() => onOpen(session)} />} />
      <SessionCardPlanLine plan={plan} />
      {words
        ? <SessionCardBody asked={words.asked} plan={plan} steps={question ? undefined : steps} reply={question ? undefined : reply} />
        : <SessionCardBody plan={null}>{pending}</SessionCardBody>}
      {question ? <SessionCardQuestion text={question} request={state.request} /> : null}
      <SessionCardFoot session={session} state={state} pull={pull} totals={words?.totals} />
    </article>
  );
};
