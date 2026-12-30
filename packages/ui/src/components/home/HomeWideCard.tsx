import React from 'react';
import { ChatViewOptionsContext } from '@/components/chat/chatViewOptions';
import { useHomeChatPanels } from '@/hooks/useHomeChatPanels';
import { useNearView } from '@/hooks/useNearView';
import { useI18n } from '@/lib/i18n';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useHomeChatViewSource } from '@/stores/useHomeViewStore';
import { normalizeContextPanelDirectoryKey } from '@/stores/useUIStore';
import type { HomeItemProps } from './HomeCard';
import { CardFoot, CardHead, QuestionMark, StepLine, TaskLine, TaskSegments } from './HomeCardParts';
import { HomeCardActions } from './HomeCardActions';
import { homeFlowKey } from './homeFlowKey';
import { homeMorphStyle, useHomeViewChanging } from './homeMorph';
import { TranscriptSkeleton, type CardTranscript } from './HomeTranscript';
import { useHomeCardText, useHomeStep, type HomeCardFacts } from './useHomeCardText';

const CONTROL = 'a, button, input, textarea, select, summary, iframe, [role="button"], [role^="menuitem"], [contenteditable="true"]';

export const HomeWideCard: React.FC<HomeCardFacts & HomeItemProps & { onOpenFull: HomeItemProps['onOpen']; Transcript: CardTranscript }> = ({ lit, onOpen, onOpenFull, Transcript, ...facts }) => {
  const { t } = useI18n();
  const { card, place, words } = facts;
  const { session, look } = card;
  const { task, question } = useHomeCardText(facts);
  const step = useHomeStep(card);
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
      data-home-look={look}
      data-lit={lit || undefined}
      onClickCapture={followPanelsOfClick}
      onClick={onClick}
      style={homeMorphStyle(session.id)}
      className="home-wide app-region-no-drag"
    >
      <CardHead
        session={session}
        place={place}
        title={(
          <button type="button" data-home-item="card" data-home-id={session.id} onClick={open} dir="auto" className="truncate rounded-sm oc-ui-start-align text-start typography-ui-label font-medium text-foreground outline-none">
            {title}
          </button>
        )}
      >
        <HomeCardActions session={session} onOpenFull={openFull} />
      </CardHead>
      <TaskSegments task={task} />
      {task?.kind === 'step' ? <TaskLine task={task} className="px-4 pt-2" /> : null}
      <div className="relative min-h-0 flex-1 select-text">
        <ChatViewOptionsContext.Provider value={useHomeChatViewSource(session.id)}>
          {showsConversation ? <Transcript sessionId={session.id} directory={directory} working={look === 'running'} onOpen={open} /> : <TranscriptSkeleton />}
        </ChatViewOptionsContext.Provider>
      </div>
      {step ? <StepLine card={card} text={step} className="px-4 pb-2.5 pt-1.5" /> : null}
      {question ? (
        <div className="home-question typography-ui-label">
          <QuestionMark />
          <span dir="auto" className="line-clamp-2 oc-ui-start-align [overflow-wrap:anywhere]">{question}</span>
        </div>
      ) : null}
      <CardFoot card={card} totals={words?.totals} />
    </article>
  );
};
