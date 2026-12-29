import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { openSubagentsPanel } from '@/components/chat/subagents/panel';
import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { useShownSession } from '@/components/chat/column/useShownSession';
import { registerFloatingPanelClearanceReader } from '@/components/chat/composer/state/composerInsetReaders';
import { useChatSurfaceMode } from '@/components/chat/useChatSurfaceMode';
import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useBuddyPlacement } from '@/hooks/useBuddyPlacement';
import { isVSCodeRuntime } from '@/lib/desktop';
import { useI18n } from '@/lib/i18n';
import type { Message } from '@/lib/opencode/model';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { useDirectorySync } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { arrangeBuddies } from './buddyState';
import { Buddy } from './Buddy';
import { useBuddyTeam } from './useBuddyTeam';

const SIZE_PX = { small: 28, medium: 36, large: 48 } as const;
const SHOWN = 6;
const SHOWN_NARROW = 3;
const COUNT_PX = 32;
const PILL_NEEDS_PX = 360;

const lastPromptIdOf = (messages: readonly Message[]): string | null => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') return messages[index].id;
  }
  return null;
};

const useLastPromptId = (sessionId: string | null, directory: string | null): string | null => useDirectorySync(
  React.useCallback((state: State) => (
    sessionId ? lastPromptIdOf(state.message[sessionId] ?? []) : null
  ), [sessionId]),
  directory ?? undefined,
);

const BuddyRow: React.FC = () => {
  const { t } = useI18n();
  const { session } = useShownSession();
  const { root, buddies, swarmUnreadable, dismiss } = useBuddyTeam(session.sessionId, session.directory);
  const lastPromptId = useLastPromptId(root.id, root.directory);
  const { room, chat, textColumnRef } = useBuddyPlacement();
  const size = useUIStore((state) => state.buddySize);
  const position = useUIStore((state) => state.buddyPosition);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const reducedMotion = useReducedMotion();

  const beside = position !== 'composer' && room?.beside === true;
  const { shown, overflow } = arrangeBuddies(buddies, room?.narrow ? SHOWN_NARROW : SHOWN);
  const rowWidth = shown.length * SIZE_PX[size] * 1.5 + (overflow > 0 ? COUNT_PX : 0);
  const tight = room !== null && shown.length > 0 && !beside && room.width - rowWidth < PILL_NEEDS_PX;
  const order = shown.map(({ id }) => id).join(' ');
  // SAFETY: CSS custom properties are valid inline styles; React's type lists only standard ones.
  const style = { '--size': `${SIZE_PX[size]}px`, transform: beside ? undefined : 'translateY(calc(-1 * var(--chat-floating-panel-clearance, 0px)))' } as React.CSSProperties;

  return (
    <>
      <div ref={textColumnRef} aria-hidden className="chat-message-column pointer-events-none h-0" />
      {room && (shown.length > 0 || swarmUnreadable) ? (
        <div
          ref={registerFloatingPanelClearanceReader}
          className={cn('pointer-events-none absolute bottom-full', beside ? 'inset-s-3.5 mb-3.5' : 'inset-x-0')}
          style={style}
        >
          <div className={beside ? undefined : 'chat-input-column'}>
            <div
              role="group"
              aria-label={t('chat.buddies.group')}
              data-agent-buddies={beside ? 'beside' : 'composer'}
              data-buddies-tight={tight ? size : undefined}
              className={cn('flex', beside ? 'flex-col items-start gap-2.5' : 'items-end justify-end gap-[calc(var(--size)/2)] pe-5')}
            >
              {swarmUnreadable ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span role="img" tabIndex={0} aria-label={t('chat.buddies.swarmUnreadable')} className="pointer-events-auto mb-1.5 rounded text-[var(--status-warning)]">
                      <Icon name="alert" className="size-3.5" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" sideOffset={6}>{t('chat.buddies.swarmUnreadable')}</TooltipContent>
                </Tooltip>
              ) : null}
              {overflow > 0 && root.directory ? (
                <button
                  type="button"
                  onClick={() => root.directory && openSubagentsPanel(root.directory)}
                  aria-label={t('chat.buddies.more', { count: overflow })}
                  className="pointer-events-auto mb-1 rounded px-1 typography-meta tabular-nums text-muted-foreground hover:text-foreground"
                >
                  <span dir="ltr">{`+${overflow}`}</span>
                </button>
              ) : null}
              {shown.map((buddy) => (
                <motion.div key={`${root.id}:${buddy.id}`} layout={reducedMotion ? false : 'position'} layoutDependency={order} transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}>
                  <Buddy
                    buddy={buddy}
                    directory={root.directory}
                    lastPromptId={lastPromptId}
                    beside={beside}
                    named={beside && room.names}
                    chat={chat}
                    composerHeight={room.composerHeight}
                    open={openId === buddy.id}
                    onOpenChange={setOpenId}
                    onGone={dismiss}
                  />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};

export const AgentBuddies: React.FC = () => {
  const { pinned } = useChatColumnActions();
  const surface = useChatSurfaceMode();
  const isMobile = useUIStore((state) => state.isMobile);
  return pinned || isMobile || surface === 'mini-chat' || isVSCodeRuntime() ? null : <BuddyRow />;
};
