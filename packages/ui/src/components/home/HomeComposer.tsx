import React from 'react';
import { ChatInput } from '@/components/chat/ChatInput';
import { ChatSurfaceProvider } from '@/components/chat/ChatSurfaceContext';
import type { ChatColumnActions } from '@/components/chat/chatColumnSession';
import { ChatColumnProviders } from '@/components/chat/column/ChatColumnProviders';
import { useMobileCommentComposerOwner } from '@/components/chat/composer/comment/MobileCommentComposerContext';
import { CHAT_INPUT_EDITOR_SELECTOR } from '@/components/chat/composer/editor/dom';
import { useChatQuoteHighlightStore } from '@/components/chat/hooks/chatQuoteHighlightStore';
import { useHoldHomeDraft } from '@/hooks/useHoldHomeDraft';
import type { Session } from '@/lib/opencode/model';
import { useSessionUIStore } from '@/sync/session-ui-store';

const noScroll = () => undefined;

export const HomeComposer: React.FC<{
  active: boolean;
  onOpen: (session: Pick<Session, 'id'>) => void;
  onSent: (sessionId: string, from: DOMRect) => void;
}> = ({ active, onOpen, onSent }) => {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const sessionId = useSessionUIStore((state) => state.currentSessionId);
  const directory = useSessionUIStore((state) => state.currentSessionDirectory);
  const session = React.useMemo(() => ({ sessionId, directory }), [directory, sessionId]);
  const mobileCommentComposer = useMobileCommentComposerOwner();
  const quoteHighlights = useChatQuoteHighlightStore();
  const actions = React.useMemo<ChatColumnActions>(() => ({
    pinned: false,
    openSession: (id) => onOpen({ id }),
    openTimelineDialog: () => undefined,
    focusInput: () => boxRef.current?.querySelector<HTMLElement>(CHAT_INPUT_EDITOR_SELECTOR)?.focus({ preventScroll: true }),
  }), [onOpen]);
  useHoldHomeDraft((id) => {
    const from = boxRef.current?.querySelector('[data-composer-send]')?.getBoundingClientRect();
    if (from) onSent(id, from);
  });

  return (
    <div ref={boxRef} data-home-box data-composer-bound className="home-column home-box select-text">
      <ChatSurfaceProvider mode="home">
        <ChatColumnProviders session={session} actions={actions} mobileCommentComposer={mobileCommentComposer} quoteHighlights={quoteHighlights}>
          <ChatInput active={active} scrollToBottom={noScroll} />
        </ChatColumnProviders>
      </ChatSurfaceProvider>
    </div>
  );
};
