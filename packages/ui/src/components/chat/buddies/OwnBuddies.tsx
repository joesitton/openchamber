import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { useBuddyStage } from '@/hooks/useBuddyStage';
import { useOwnBuddyState } from '@/hooks/useOwnBuddyState';
import { useI18n } from '@/lib/i18n';
import { useUIStore } from '@/stores/useUIStore';
import { useSession } from '@/sync/sync-context';
import { BUDDY_COATS, type BuddyState, type DressedLook } from './buddyState';
import { BuddyPicker } from './BuddyPicker';
import { BuddyPopup } from './BuddyPopup';

type Styles = React.CSSProperties & Record<`--${string}`, string>;
type SessionRef = { id: string; directory: string | null };

const BEHIND_STYLE: Styles = { '--size': 'calc(var(--oc-own-size) * 0.72)' };
const BUTTON_CLASS = 'pointer-events-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]';

const labelKeyOf = (state: BuddyState | 'rest') => {
  if (state === 'needs') return 'chat.buddies.state.needsYou';
  if (state === 'failed') return 'chat.workStatus.subagent.failed';
  if (state === 'idle') return 'chat.agentStatus.retry';
  return state === 'rest' ? 'chat.buddies.state.idle' : 'chat.buddies.state.working';
};

const useMainLook = (): DressedLook => {
  const kind = useUIStore((state) => state.mainBuddyKind);
  const coat = useUIStore((state) => state.mainBuddyCoat);
  return { kind, coat: BUDDY_COATS.indexOf(coat), hasHat: false };
};

const useStanding = ({ id, directory }: SessionRef, look: DressedLook, { watching = false, answersForHelpers = false } = {}) => {
  const { t } = useI18n();
  const paused = React.useContext(ClockPausedContext);
  const state = useOwnBuddyState(id, directory, answersForHelpers);
  const [hovered, setHovered] = React.useState(false);
  const isMotionless = state === 'rest' || state === 'failed';
  const { hostRef, push } = useBuddyStage({ look, state, hovered, watching, still: isMotionless && !hovered && !watching });
  return {
    stateLabel: t(labelKeyOf(state)),
    drawing: <span ref={hostRef} aria-hidden data-paused={paused ? '' : undefined} />,
    pointer: {
      'data-own-buddy-state': state,
      onPointerEnter: (event: React.PointerEvent) => event.pointerType === 'mouse' && setHovered(true),
      onPointerLeave: (event: React.PointerEvent) => setHovered(event.currentTarget.matches(':focus-visible')),
      onPointerMove: (event: React.PointerEvent) => push(event.movementX),
      onFocus: (event: React.FocusEvent) => event.currentTarget.matches(':focus-visible') && setHovered(true),
      onBlur: (event: React.FocusEvent) => setHovered(event.currentTarget.matches(':hover')),
    },
  };
};

const PickableBuddy: React.FC<{ session: SessionRef; chat: HTMLElement | null }> = ({ session, chat }) => {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const { drawing, pointer, stateLabel } = useStanding(session, useMainLook(), { watching: open });
  return (
    <Popover.Root open={open} modal={false} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={`${t('chat.buddies.change')}, ${stateLabel}`} className={BUTTON_CLASS} {...pointer}>{drawing}</Popover.Trigger>
      <BuddyPopup label={t('chat.buddies.pick')} chat={chat} sideOffset={18}><BuddyPicker /></BuddyPopup>
    </Popover.Root>
  );
};

const SubagentBuddy: React.FC<{ session: SessionRef; look: DressedLook }> = ({ session, look }) => {
  const { t } = useI18n();
  const title = useSession(session.id, session.directory ?? undefined)?.title?.trim() || t('chat.workStatus.subagent.untitled');
  const { drawing, pointer, stateLabel } = useStanding(session, look, { answersForHelpers: true });
  return <span role="img" aria-label={`${title}, ${stateLabel}`} className="pointer-events-auto" {...pointer}>{drawing}</span>;
};

const MainBuddyBehind: React.FC<{ main: SessionRef }> = ({ main }) => {
  const { t } = useI18n();
  const { openSession } = useChatColumnActions();
  const title = useSession(main.id, main.directory ?? undefined)?.title?.trim();
  const { drawing, pointer, stateLabel } = useStanding(main, useMainLook());
  const label = title ? t('chat.container.returnToParent.titleNamed', { title }) : t('chat.container.returnToParent.title');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={`${label}, ${stateLabel}`} onClick={() => openSession(main.id, main.directory)} style={BEHIND_STYLE} className={BUTTON_CLASS} {...pointer}>
          {drawing}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>{label}</TooltipContent>
    </Tooltip>
  );
};

type Props = {
  session: SessionRef;
  main: SessionRef;
  look: DressedLook | null;
  chat: HTMLElement | null;
  size: string;
  tight: string | undefined;
};

export const OwnBuddies: React.FC<Props> = ({ session, main, look, chat, size, tight }) => {
  const inSubagent = session.id !== main.id;
  return (
    <div
      data-own-buddies={size}
      data-with-main={inSubagent ? '' : undefined}
      data-buddies-tight={tight}
      className="flex items-end gap-[calc(var(--size)/5)] ps-3"
    >
      {inSubagent ? <MainBuddyBehind key={main.id} main={main} /> : <PickableBuddy key={session.id} session={session} chat={chat} />}
      {inSubagent && look ? <SubagentBuddy key={session.id} session={session} look={look} /> : null}
    </div>
  );
};
