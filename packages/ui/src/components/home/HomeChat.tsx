import React from 'react';
import { ChatViewOptionsContext } from '@/components/chat/chatViewOptions';
import { ChatSurfaceProvider } from '@/components/chat/ChatSurfaceContext';
import { nextOpenEditsMode } from '@/components/chat/lib/openEdits';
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
import { HomeCardActions } from './HomeCardActions';
import { CardFoot, CardHead, TaskLine, TaskSegments } from './HomeCardParts';
import { homeMorphSettled, homeMorphStyle } from './homeMorph';
import { useHomeCardText, type HomeCardFacts } from './useHomeCardText';

export type PinnedChat = React.ComponentType<{ pinnedSession: { sessionId: string; directory: string | null } }>;

export const HomeChat: React.FC<HomeCardFacts & { onOpenFull: (session: Session) => void; Chat: PinnedChat }> = ({ onOpenFull, Chat, ...facts }) => {
  const { t } = useI18n();
  const { card, place, words } = facts;
  const { session } = card;
  const directory = normalizeContextPanelDirectoryKey(resolveGlobalSessionDirectory(session) ?? session.directory);
  const { task } = useHomeCardText(facts);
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
      data-home-look={card.look}
      aria-label={session.title || t('sessions.sidebar.session.untitled')}
      onClickCapture={followPanelsOfClick}
      style={homeMorphStyle(session.id)}
      className="home-chat select-text"
    >
      <div aria-hidden="true" className="home-chat-frame" />
      <header className="select-none">
        <CardHead session={session} place={place}><HomeCardActions session={session} onOpenFull={openFull} /></CardHead>
        <TaskSegments task={task} />
        {task?.kind === 'step' ? <TaskLine task={task} className="px-4 pt-2" /> : null}
      </header>
      <div ref={measure} className="min-h-0 flex-1">
        <ChatSurfaceProvider mode="home">
          <ChatViewOptionsContext.Provider value={view}><Chat pinnedSession={pinnedSession} /></ChatViewOptionsContext.Provider>
        </ChatSurfaceProvider>
      </div>
      <div className="home-chat-under select-none">
        <CardFoot card={card} totals={words?.totals} showSteps />
      </div>
    </section>
  );
};
