import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useOpenChildSession } from '@/components/chat/work-status/useOpenChildSession';
import { Icon } from '@/components/icon/Icon';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { useBuddyActivity } from '@/hooks/useBuddyActivity';
import { useBuddyDeparture } from '@/hooks/useBuddyDeparture';
import { useBuddyStage } from '@/hooks/useBuddyStage';
import { useI18n } from '@/lib/i18n';
import { copySessionId } from '@/lib/sessionClipboard';
import { cn } from '@/lib/utils';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { CHEER_MS, type BuddyState } from './buddyState';
import { BuddyBubble } from './BuddyBubble';
import { BuddyName } from './BuddyName';
import { BuddyPopup } from './BuddyPopup';
import { canGesture, type Gesture, type Toward } from './swarmMail';
import type { StagedBuddy } from './useBuddyTeam';

const STATE_KEYS = {
  needs: 'chat.buddies.state.needsYou',
  blocked: 'chat.buddies.state.blocked',
  queued: 'chat.buddies.state.queued',
  idle: 'chat.buddies.state.idle',
  done: 'chat.workStatus.subagent.done',
  failed: 'chat.workStatus.subagent.failed',
} as const;
const STATE_COLORS = { needs: 'text-[var(--status-warning)]', done: 'text-[var(--status-success)]', failed: 'text-[var(--status-error)]', blocked: 'text-muted-foreground', queued: 'text-muted-foreground', idle: 'text-muted-foreground' } as const;

const isSettled = (state: BuddyState): state is keyof typeof STATE_KEYS => state in STATE_KEYS;

type Props = {
  buddy: StagedBuddy;
  gesture: Gesture | null;
  waitsToward: Toward | null;
  isCheerTime: boolean;
  directory: string | null;
  beside: boolean;
  named: boolean;
  chat: HTMLElement | null;
  composerHeight: number;
  open: boolean;
  onOpenChange: (id: string | null) => void;
  onGone: (id: string) => void;
};

const useFailureSeen = (failed: boolean, open: boolean, promptedSinceFailure: boolean): boolean => {
  const [opened, setOpened] = React.useState(false);
  if (failed && open && !opened) setOpened(true);
  if (!failed && opened) setOpened(false);
  return failed && !open && (opened || promptedSinceFailure);
};

export const Buddy: React.FC<Props> = ({ buddy, gesture, waitsToward, isCheerTime, directory, beside, named, chat, composerHeight, open, onOpenChange, onGone }) => {
  const { t } = useI18n();
  const { id, row, look } = buddy;
  const childDirectory = sessionReadDirectory(id, row.child.directory) || directory;
  const state = useBuddyActivity(buddy, childDirectory);
  const [hovered, setHovered] = React.useState(false);
  const paused = React.useContext(ClockPausedContext);
  const openSideChat = useOpenChildSession(directory);

  const failureSeen = useFailureSeen(state === 'failed', open, buddy.promptedSinceFailure);
  const awaitsTeam = state === 'done' && buddy.cheersWithSwarm && !isCheerTime;
  const doneStay = state === 'done' && !awaitsTeam && !hovered && !open ? CHEER_MS : null;
  const leaving = useBuddyDeparture(failureSeen ? 0 : doneStay, React.useCallback(() => onGone(id), [id, onGone]));
  const acted = canGesture(state) ? gesture : null;
  const toward = state === 'queued' ? waitsToward : acted?.toward;
  const { hostRef, push } = useBuddyStage({ look, state: leaving ? 'leave' : awaitsTeam ? 'ready' : acted?.act ?? state, hovered, watching: open, helpers: buddy.helpers });

  const title = row.child.title?.trim() || t('chat.workStatus.subagent.untitled');
  const stateLabel = t(isSettled(state) ? STATE_KEYS[state] : 'chat.buddies.state.working');

  return (
    <Popover.Root open={open} modal={false} onOpenChange={(next) => onOpenChange(next ? id : null)}>
      <ContextMenu>
        <ContextMenuTrigger render={<div className="pointer-events-auto" />}>
          <Popover.Trigger
            data-buddy-state={state}
            aria-label={`${title}, ${stateLabel}`}
            onClick={(event) => {
              if (!event.shiftKey) return;
              event.preventBaseUIHandler();
              openSideChat(id, title, row.child.directory);
            }}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
            onPointerLeave={(event) => setHovered(event.currentTarget.matches(':focus-visible'))}
            onPointerMove={(event) => push(event.movementX)}
            onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered(true)}
            onBlur={(event) => setHovered(event.currentTarget.matches(':hover'))}
            className={cn(
              'relative flex items-end rounded-lg text-start outline-none focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              beside ? 'gap-3' : 'before:absolute before:-top-3 before:bottom-0 before:inset-x-[calc(var(--size)/-4)]',
            )}
          >
            <span ref={hostRef} aria-hidden data-buddy-id={id} data-toward={toward ?? undefined} data-free={beside ? '' : undefined} data-paused={paused ? '' : undefined} />
            {!beside && buddy.memberName && !open ? <BuddyName name={buddy.memberName} /> : null}
            {named ? (
              <span className="flex w-24 min-w-0 flex-col pb-0.5">
                <span dir="auto" className="truncate typography-meta text-foreground">{title}</span>
                <span className={cn('truncate typography-micro', isSettled(state) ? STATE_COLORS[state] : 'text-[var(--status-info)]')}>{stateLabel}</span>
              </span>
            ) : null}
          </Popover.Trigger>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => void copySessionId(id, t)}>
            <Icon name="file-copy" />
            {t('sessions.sidebar.session.menu.copyId')}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <BuddyPopup label={title} chat={chat} sideOffset={beside ? 14 : state === 'done' || state === 'blocked' ? 26 : 18} besideComposerHeight={beside ? composerHeight : undefined}>
        <BuddyBubble buddy={buddy} state={state} title={title} directory={childDirectory} openSideChat={openSideChat} onLeave={() => onOpenChange(null)} />
      </BuddyPopup>
    </Popover.Root>
  );
};
