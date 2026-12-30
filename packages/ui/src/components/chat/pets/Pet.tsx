import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useOpenChildSession } from '@/components/chat/work-status/useOpenChildSession';
import { Icon } from '@/components/icon/Icon';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { usePetActivity } from '@/hooks/usePetActivity';
import { usePetDeparture } from '@/hooks/usePetDeparture';
import { usePetStage } from '@/hooks/usePetStage';
import { useI18n } from '@/lib/i18n';
import { copySessionId } from '@/lib/sessionClipboard';
import { cn } from '@/lib/utils';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { CHEER_MS, type PetState } from './petState';
import { PetBubble } from './PetBubble';
import { PetName } from './PetName';
import { PetPopup } from './PetPopup';
import { canGesture, type Gesture, type Toward } from './swarmMail';
import type { StagedPet } from './usePetTeam';

const STATE_KEYS = {
  needs: 'chat.pets.state.needsYou',
  blocked: 'chat.pets.state.blocked',
  queued: 'chat.pets.state.queued',
  idle: 'chat.pets.state.idle',
  done: 'chat.workStatus.subagent.done',
  failed: 'chat.workStatus.subagent.failed',
} as const;
const STATE_COLORS = { needs: 'text-[var(--status-warning)]', done: 'text-[var(--status-success)]', failed: 'text-[var(--status-error)]', blocked: 'text-muted-foreground', queued: 'text-muted-foreground', idle: 'text-muted-foreground' } as const;

const isSettled = (state: PetState): state is keyof typeof STATE_KEYS => state in STATE_KEYS;

type Props = {
  pet: StagedPet;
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

export const Pet: React.FC<Props> = ({ pet, gesture, waitsToward, isCheerTime, directory, beside, named, chat, composerHeight, open, onOpenChange, onGone }) => {
  const { t } = useI18n();
  const { id, row, look } = pet;
  const childDirectory = sessionReadDirectory(id, row.child.directory) || directory;
  const state = usePetActivity(pet, childDirectory);
  const [hovered, setHovered] = React.useState(false);
  const paused = React.useContext(ClockPausedContext);
  const openSideChat = useOpenChildSession(directory);

  const failureSeen = useFailureSeen(state === 'failed', open, pet.promptedSinceFailure);
  const awaitsTeam = state === 'done' && pet.cheersWithSwarm && !isCheerTime;
  const doneStay = state === 'done' && !awaitsTeam && !hovered && !open ? CHEER_MS : null;
  const leaving = usePetDeparture(failureSeen ? 0 : doneStay, React.useCallback(() => onGone(id), [id, onGone]));
  const acted = canGesture(state) ? gesture : null;
  const toward = state === 'queued' ? waitsToward : acted?.toward;
  const { hostRef, push } = usePetStage({ look, state: leaving ? 'leave' : awaitsTeam ? 'ready' : acted?.act ?? state, hovered, watching: open, helpers: pet.helpers });

  const title = row.child.title?.trim() || t('chat.workStatus.subagent.untitled');
  const stateLabel = t(isSettled(state) ? STATE_KEYS[state] : 'chat.pets.state.working');

  return (
    <Popover.Root open={open} modal={false} onOpenChange={(next) => onOpenChange(next ? id : null)}>
      <ContextMenu>
        <ContextMenuTrigger render={<div className="pointer-events-auto" />}>
          <Popover.Trigger
            data-pet-state={state}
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
            <span ref={hostRef} aria-hidden data-pet-id={id} data-toward={toward ?? undefined} data-free={beside ? '' : undefined} data-paused={paused ? '' : undefined} />
            {!beside && pet.memberName && !open ? <PetName name={pet.memberName} /> : null}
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
      <PetPopup label={title} chat={chat} sideOffset={beside ? 14 : state === 'done' || state === 'blocked' ? 26 : 18} besideComposerHeight={beside ? composerHeight : undefined}>
        <PetBubble pet={pet} state={state} title={title} directory={childDirectory} openSideChat={openSideChat} onLeave={() => onOpenChange(null)} />
      </PetPopup>
    </Popover.Root>
  );
};
