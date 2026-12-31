import React from 'react';
import { ChatViewOptionsContext } from '@/components/chat/chatViewOptions';
import { SessionCardFoot, SessionCardHead, SessionCardPlanLine, SessionCardQuestion, SessionCardSteps, SessionCardTask } from '@/components/session-card/SessionCard';
import { useSessionCard } from '@/components/session-card/useSessionCard';
import { useHomeChatPanels } from '@/hooks/useHomeChatPanels';
import { useNearView } from '@/hooks/useNearView';
import { useI18n } from '@/lib/i18n';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useHomeChatViewSource } from '@/stores/useHomeViewStore';
import { normalizeContextPanelDirectoryKey } from '@/stores/useUIStore';
import type { HomeCardFacts, HomeItemProps } from './HomeCard';
import { HomeCardActions } from './HomeCardActions';
import { homeFlowKey } from './homeFlowKey';
import { homeMorphStyle, useHomeViewChanging } from './homeMorph';
import { TranscriptSkeleton, type CardTranscript } from './HomeTranscript';

const CONTROL = 'a, button, input, textarea, select, summary, iframe, [role="button"], [role^="menuitem"], [contenteditable="true"]';

export const HomeWideCard: React.FC<HomeCardFacts & HomeItemProps & { onOpenFull: HomeItemProps['onOpen']; Transcript: CardTranscript }> = ({ card: { session, state, pull }, place, asked, words, lit, onOpen, onOpenFull, Transcript }) => {
  const { t } = useI18n();
  const { plan, steps, question } = useSessionCard({ session, state, words, asked });
  const [cardRef, isNear] = useNearView<HTMLElement>();
  const isChangingView = useHomeViewChanging();
  const showsConversation = React.useDeferredValue(isNear && !isChangingView);
  const directory = normalizeContextPanelDirectoryKey(resolveGlobalSessionDirectory(session) ?? session.directory);
  const open = React.useCallback(() => onOpen(session), [onOpen, session]);
  const openFull = React.useCallback(() => onOpenFull(session), [onOpenFull, session]);
  const followPanelsOfClick = useHomeChatPanels(session.id, openFull, 'onClick');
  const title = session.title || t('sessions.sidebar.session.untitled');

  const onClick = (event: React.MouseEvent<HTMLElement>) => {
    const { target, currentTarget } = event;
    if (!(target instanceof Element) || !currentTarget.contains(target) || target.closest(CONTROL)) return;
    if (window.getSelection()?.isCollapsed === false) return;
    open();
  };

  return (
    <article
      ref={cardRef}
      aria-label={title}
      data-home-id={session.id}
      {...homeFlowKey(session.id)}
      data-card-look={state.look}
      data-lit={lit || undefined}
      onClickCapture={followPanelsOfClick}
      onClick={onClick}
      style={homeMorphStyle(session.id)}
      className="session-card home-wide app-region-no-drag"
    >
      <SessionCardHead
        session={session}
        subtitle={place}
        title={(
          <button type="button" data-home-item="card" data-home-id={session.id} onClick={open} dir="auto" className="truncate rounded-sm oc-ui-start-align text-start typography-ui-label font-medium text-foreground outline-none">
            {title}
          </button>
        )}
      >
        <HomeCardActions session={session} onOpenFull={openFull} />
      </SessionCardHead>
      <SessionCardPlanLine plan={plan} />
      {plan ? <SessionCardTask plan={plan} className="px-4 pt-2" /> : null}
      <div className="relative min-h-0 flex-1 select-text">
        <ChatViewOptionsContext.Provider value={useHomeChatViewSource(session.id)}>
          {showsConversation ? <Transcript sessionId={session.id} directory={directory} working={state.look === 'running'} onOpen={open} /> : <TranscriptSkeleton />}
        </ChatViewOptionsContext.Provider>
      </div>
      <SessionCardSteps steps={steps} className="px-4 pb-2.5 pt-1.5" />
      {question ? <SessionCardQuestion text={question} /> : null}
      <SessionCardFoot session={session} state={state} pull={pull} totals={words?.totals} showsSteps />
    </article>
  );
};
