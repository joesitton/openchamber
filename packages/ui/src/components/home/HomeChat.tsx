import React from 'react';
import { ChatViewOptionsContext } from '@/components/chat/chatViewOptions';
import { ChatSurfaceProvider } from '@/components/chat/ChatSurfaceContext';
import { nextOpenEditsMode } from '@/components/chat/lib/openEdits';
import { SessionCardFoot, SessionCardHead, SessionCardPlanLine, SessionCardSteps, SessionCardTask } from '@/components/session-card/SessionCard';
import { useSessionCard } from '@/components/session-card/useSessionCard';
import { useComposerSlotHeight } from '@/hooks/useComposerSlotHeight';
import { useFocusComposerOnMount } from '@/hooks/useFocusComposerOnMount';
import { useHomeChatPanels } from '@/hooks/useHomeChatPanels';
import { useKeybind } from '@/hooks/useKeybind';
import { useMarkChatViewed } from '@/hooks/useMarkChatViewed';
import { useWideEnoughForEdits } from '@/hooks/useWideEnoughForEdits';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useHomeChatViewSource, useHomeViewStore } from '@/stores/useHomeViewStore';
import { normalizeContextPanelDirectoryKey, useUIStore } from '@/stores/useUIStore';
import type { HomeCardFacts } from './HomeCard';
import { HomeCardActions } from './HomeCardActions';
import { homeMorphSettled, homeMorphStyle } from './homeMorph';

export type PinnedChat = React.ComponentType<{ pinnedSession: { sessionId: string; directory: string | null } }>;

export const HomeChat: React.FC<HomeCardFacts & { onOpenFull: (session: Session) => void; Chat: PinnedChat }> = ({ card: { session, state, pull }, place, asked, words, onOpenFull, Chat }) => {
  const { t } = useI18n();
  const directory = normalizeContextPanelDirectoryKey(resolveGlobalSessionDirectory(session) ?? session.directory);
  const { plan, steps, question } = useSessionCard({ session, state, words, asked });
  const view = useHomeChatViewSource(session.id);
  const [measure, wide] = useWideEnoughForEdits();
  useKeybind('toggle_live_edits', () => useHomeViewStore.getState().changeChatView(session.id, {
    openEditsWhileWorking: nextOpenEditsMode(view.getState().openEditsWhileWorking, useUIStore.getState().lastOpenEditsMode, wide),
  }));
  const pinnedSession = React.useMemo(() => ({ sessionId: session.id, directory }), [directory, session.id]);
  const sectionRef = React.useRef<HTMLElement>(null);
  const openFull = React.useCallback(() => onOpenFull(session), [onOpenFull, session]);
  const followPanelsOfClick = useHomeChatPanels(session.id, openFull);
  useMarkChatViewed(session.id, directory);
  useFocusComposerOnMount(sectionRef, homeMorphSettled);
  useComposerSlotHeight(sectionRef, '--home-box-height');

  return (
    <section
      ref={sectionRef}
      data-home-chat
      data-card-look={state.look}
      aria-label={session.title || t('sessions.sidebar.session.untitled')}
      onClickCapture={followPanelsOfClick}
      style={homeMorphStyle(session.id)}
      className="session-card home-chat select-text"
    >
      <div aria-hidden="true" className="home-chat-frame" />
      <header className="select-none">
        <SessionCardHead session={session} subtitle={place}><HomeCardActions session={session} onOpenFull={openFull} /></SessionCardHead>
        <SessionCardPlanLine plan={plan} />
        {plan ? <SessionCardTask plan={plan} className="px-4 pt-2" /> : null}
      </header>
      <div ref={measure} className="min-h-0 flex-1">
        <ChatSurfaceProvider mode="home">
          <ChatViewOptionsContext.Provider value={view}><Chat pinnedSession={pinnedSession} /></ChatViewOptionsContext.Provider>
        </ChatSurfaceProvider>
      </div>
      <div className="home-chat-under select-none">
        <SessionCardSteps steps={question === null ? steps : []} className="px-4 pb-2.5 pt-1.5" />
        <SessionCardFoot session={session} state={state} pull={pull} totals={words?.totals} showsSteps />
      </div>
    </section>
  );
};
