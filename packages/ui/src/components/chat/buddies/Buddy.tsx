import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useOpenChildSession } from '@/components/chat/work-status/useOpenChildSession';
import { readLatestTool } from '@/components/chat/work-status/subagentActivity';
import { Icon } from '@/components/icon/Icon';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { useBuddyDeparture } from '@/hooks/useBuddyDeparture';
import { useBuddyStage } from '@/hooks/useBuddyStage';
import { useShownActivity } from '@/hooks/useShownActivity';
import { useI18n } from '@/lib/i18n';
import type { ToolPart } from '@/lib/opencode/model';
import { copySessionId } from '@/lib/sessionClipboard';
import { cn } from '@/lib/utils';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { useDirectorySync } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { activityOfTool, type BuddyState, type LatestCall } from './buddyState';
import { BuddyBubble } from './BuddyBubble';
import type { StagedBuddy } from './useBuddyTeam';

const CHEER_MS = 3_000;
const STATE_KEYS = {
  needs: 'chat.buddies.state.needsYou',
  queued: 'chat.buddies.state.queued',
  idle: 'chat.buddies.state.idle',
  done: 'chat.workStatus.subagent.done',
  failed: 'chat.workStatus.subagent.failed',
} as const;
const STATE_COLORS = { needs: 'text-[var(--status-warning)]', done: 'text-[var(--status-success)]', failed: 'text-[var(--status-error)]', queued: 'text-muted-foreground', idle: 'text-muted-foreground' } as const;

const isSettled = (state: BuddyState): state is keyof typeof STATE_KEYS => state in STATE_KEYS;

type Props = {
  buddy: StagedBuddy;
  directory: string | null;
  beside: boolean;
  named: boolean;
  chat: HTMLElement | null;
  composerHeight: number;
  open: boolean;
  onOpenChange: (id: string | null) => void;
  onGone: (id: string) => void;
};

const encodeCall = (part: ToolPart): string => {
  const call: LatestCall = { id: part.id, activity: activityOfTool(part.tool), running: part.state.status === 'running' || part.state.status === 'pending' };
  return JSON.stringify(call);
};

const decodeCall = (encoded: string): LatestCall | null => {
  if (!encoded) return null;
  const call: LatestCall = JSON.parse(encoded);
  return call;
};

const useBuddyActivity = ({ id, state, running }: StagedBuddy, directory: string | null): BuddyState => {
  const encoded = useDirectorySync(
    React.useCallback((store: State) => {
      const part = running ? readLatestTool(store.message[id], store.part) : null;
      return part ? encodeCall(part) : '';
    }, [id, running]),
    directory ?? undefined,
  );
  const activity = useShownActivity(decodeCall(encoded));
  const [lastKnown, setLastKnown] = React.useState<BuddyState>(state ?? 'think');
  if (state && state !== lastKnown) setLastKnown(state);
  return lastKnown === 'think' && running ? activity : lastKnown;
};

const useFailureSeen = (failed: boolean, open: boolean, promptedSinceFailure: boolean): boolean => {
  const [opened, setOpened] = React.useState(false);
  if (failed && open && !opened) setOpened(true);
  if (!failed && opened) setOpened(false);
  return failed && !open && (opened || promptedSinceFailure);
};

export const Buddy: React.FC<Props> = ({ buddy, directory, beside, named, chat, composerHeight, open, onOpenChange, onGone }) => {
  const { t } = useI18n();
  const { id, row, look } = buddy;
  const childDirectory = sessionReadDirectory(id, row.child.directory) || directory;
  const state = useBuddyActivity(buddy, childDirectory);
  const [hovered, setHovered] = React.useState(false);
  const paused = React.useContext(ClockPausedContext);
  const openSideChat = useOpenChildSession(directory);

  const failureSeen = useFailureSeen(state === 'failed', open, buddy.promptedSinceFailure);
  const doneStay = state === 'done' && !hovered && !open ? CHEER_MS : null;
  const leaving = useBuddyDeparture(failureSeen ? 0 : doneStay, React.useCallback(() => onGone(id), [id, onGone]));
  const { hostRef, push } = useBuddyStage({ look, state: leaving ? 'leave' : state, hovered, watching: open });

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
            <span ref={hostRef} aria-hidden data-free={beside ? '' : undefined} data-paused={paused ? '' : undefined} />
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
      <Popover.Portal>
        <Popover.Positioner
          side={beside ? 'inline-end' : 'top'}
          align="center"
          sideOffset={beside ? 14 : state === 'done' ? 26 : 18}
          arrowPadding={24}
          sticky={beside}
          collisionBoundary={chat ?? undefined}
          collisionPadding={{ top: 8, left: 8, right: 8, bottom: beside ? composerHeight + 8 : 8 }}
          className="app-region-no-drag z-50"
        >
          <Popover.Popup
            initialFocus={false}
            aria-label={title}
            className="oc-buddy-bubble w-[304px] max-w-[calc(100vw-1rem)] rounded-[14px] px-3.5 py-3 text-foreground outline-none"
          >
            <Popover.Arrow className="oc-buddy-bubble-arrow" />
            <BuddyBubble buddy={buddy} state={state} title={title} directory={childDirectory} openSideChat={openSideChat} onLeave={() => onOpenChange(null)} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};
