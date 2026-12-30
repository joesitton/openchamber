import React from 'react';
import { ChatErrorBoundary } from '@/components/chat/ChatErrorBoundary';
import { ChatSurfaceProvider } from '@/components/chat/ChatSurfaceContext';
import { ChatColumnActionsContext, ChatColumnSessionContext, type ChatColumnActions } from '@/components/chat/chatColumnSession';
import { ChatGuestMachine } from '@/components/chat/column/ChatGuestMachine';
import { HydrationSkeleton } from '@/components/chat/column/HydrationSkeleton';
import MessageList from '@/components/chat/MessageList';
import type { TimelineScrollContainerProps } from '@/components/chat/timeline/types';
import { Icon } from '@/components/icon/Icon';
import { AttachedOverlayScrollbar } from '@/components/ui/AttachedOverlayScrollbar';
import { useBtwTranscriptFollow } from '@/hooks/useBtwTranscriptFollow';
import { usePeekedSessionMessages } from '@/hooks/usePeekedSessionMessages';
import { useI18n } from '@/lib/i18n';
import { useStreamingStore } from '@/sync/streaming';

export type CardTranscript = React.ComponentType<{ sessionId: string; directory: string; working: boolean; onOpen: () => void }>;

const SCROLLER: TimelineScrollContainerProps = { className: 'overlay-scrollbar-container absolute inset-0 overflow-y-auto overflow-x-hidden px-4 pb-2 overscroll-contain' };

const Transcript: CardTranscript = ({ sessionId, directory, working, onOpen }) => {
  const { t } = useI18n();
  const { records, isLoaded, hasFailed } = usePeekedSessionMessages(sessionId, directory);
  const streamingId = useStreamingStore((state) => state.streamingMessageIds.get(sessionId) ?? null);
  const phase = useStreamingStore((state) => (streamingId ? state.messageStreamStates.get(streamingId)?.phase ?? null : null));
  const { scroller, endPinningReleased, registerList, onTimelineDataChange, resume } = useBtwTranscriptFollow();
  const column = React.useMemo(() => ({ sessionId, directory }), [directory, sessionId]);
  const actions = React.useMemo<ChatColumnActions>(() => ({ pinned: true, openSession: onOpen, openTimelineDialog: onOpen, focusInput: onOpen }), [onOpen]);

  if (hasFailed) return <p role="status" className="p-4 typography-ui-label text-muted-foreground">{t('header.sessionTabs.peek.loadFailed')}</p>;
  if (!isLoaded) return <HydrationSkeleton waiting={false} />;
  return (
    <ChatSurfaceProvider mode="peek">
      <ChatColumnActionsContext.Provider value={actions}>
        <ChatColumnSessionContext.Provider value={column}>
          <ChatGuestMachine>
            <MessageList
              sessionKey={sessionId}
              messages={records}
              sessionIsWorking={working}
              activeStreamingMessageId={streamingId}
              activeStreamingPhase={phase}
              isLoadingOlder={false}
              directory={directory}
              registerList={registerList}
              endPinningReleased={endPinningReleased}
              onTimelineDataChange={onTimelineDataChange}
              scrollContainerProps={SCROLLER}
            />
          </ChatGuestMachine>
        </ChatColumnSessionContext.Provider>
      </ChatColumnActionsContext.Provider>
      <AttachedOverlayScrollbar scroller={scroller} disableHorizontal />
      {endPinningReleased ? (
        <button type="button" aria-label={t('chat.scrollToBottom.aria')} onClick={resume} className="home-jump oc-control-focus app-region-no-drag">
          <Icon name="arrow-down" className="size-5" />
        </button>
      ) : null}
    </ChatSurfaceProvider>
  );
};

export const HomeTranscript: CardTranscript = (props) => (
  <ChatErrorBoundary sessionId={props.sessionId}><Transcript key={`${props.directory}\n${props.sessionId}`} {...props} /></ChatErrorBoundary>
);
