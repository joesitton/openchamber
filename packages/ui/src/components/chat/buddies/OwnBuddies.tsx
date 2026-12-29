import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { useBuddyStage } from '@/hooks/useBuddyStage';
import { useOwnBuddyState } from '@/hooks/useOwnBuddyState';
import { useThrowable } from '@/hooks/useThrowable';
import { useI18n } from '@/lib/i18n';
import { useUIStore } from '@/stores/useUIStore';
import { countActiveSubagents, useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { useSession } from '@/sync/sync-context';
import { BUDDY_COATS, type BuddyState, type DressedLook } from './buddyState';
import { BuddyName } from './BuddyName';
import { BuddyPicker } from './BuddyPicker';
import { BuddyPopup } from './BuddyPopup';
import { canGesture, type Gesture } from './swarmMail';
import type { KeptSpot } from './throwable';

type Styles = React.CSSProperties & Record<`--${string}`, string>;
type SessionRef = { id: string; directory: string | null };
type OwnState = BuddyState | 'rest';
type MainAgent = SessionRef & { state: OwnState };

const BEHIND_STYLE: Styles = { '--size': 'calc(var(--oc-own-size) * 0.72)', '--row-size': 'var(--oc-own-size)' };
const BUTTON_CLASS = 'relative pointer-events-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]';

const labelKeyOf = (state: OwnState) => {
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

type Standing = { id: string; state: OwnState; look: DressedLook; watching?: boolean; aloft?: boolean; gesture?: Gesture | null; helpers?: number };

const useStanding = ({ id, state, look, watching = false, aloft = false, gesture = null, helpers }: Standing) => {
  const { t } = useI18n();
  const paused = React.useContext(ClockPausedContext);
  const [pointed, setHovered] = React.useState(false);
  const hovered = pointed || aloft;
  const acted = canGesture(state) ? gesture : null;
  const isMotionless = (state === 'rest' || state === 'failed') && !acted;
  const { hostRef, push } = useBuddyStage({ look, state: acted?.act ?? state, hovered, watching, helpers, still: isMotionless && !hovered && !watching });
  return {
    stateLabel: t(labelKeyOf(state)),
    drawing: <span ref={hostRef} aria-hidden data-buddy-id={id} data-toward={acted?.toward ?? undefined} data-paused={paused ? '' : undefined} />,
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

type MainProps = { main: MainAgent; gesture: Gesture | null; isNamed: boolean; keptSpot: KeptSpot };

const PickableBuddy: React.FC<MainProps & { chat: HTMLElement | null }> = ({ main, gesture, chat, isNamed, keptSpot }) => {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const { slotRef, aloft } = useThrowable({ kept: keptSpot, summoned: main.state === 'needs', onLift: () => setOpen(false) });
  const { drawing, pointer, stateLabel } = useStanding({ id: main.id, state: main.state, look: useMainLook(), watching: open, aloft, gesture });
  return (
    <div ref={slotRef} className="oc-buddy-slot">
      <Popover.Root open={open} modal={false} onOpenChange={setOpen}>
        <Popover.Trigger aria-label={`${t('chat.buddies.change')}, ${stateLabel}`} className={BUTTON_CLASS} {...pointer}>
          {drawing}
          {isNamed && !open ? <BuddyName name={t('sessions.sidebar.session.leadMark')} /> : null}
        </Popover.Trigger>
        <BuddyPopup label={t('chat.buddies.pick')} chat={chat} sideOffset={18}><BuddyPicker /></BuddyPopup>
      </Popover.Root>
    </div>
  );
};

const SubagentBuddy: React.FC<{ session: SessionRef; look: DressedLook }> = ({ session, look }) => {
  const { t } = useI18n();
  const title = useSession(session.id, session.directory ?? undefined)?.title?.trim() || t('chat.workStatus.subagent.untitled');
  const helpers = useGlobalSessionStatusStore((state) => countActiveSubagents(session.id, state.activeSessionIds));
  const { drawing, pointer, stateLabel } = useStanding({ id: session.id, state: useOwnBuddyState(session.id, session.directory, true), look, helpers });
  return <span role="img" aria-label={`${title}, ${stateLabel}`} className="pointer-events-auto" {...pointer}>{drawing}</span>;
};

const MainBuddyBehind: React.FC<MainProps> = ({ main, gesture, isNamed, keptSpot }) => {
  const { t } = useI18n();
  const { openSession } = useChatColumnActions();
  const title = useSession(main.id, main.directory ?? undefined)?.title?.trim();
  const { slotRef, aloft } = useThrowable({ kept: keptSpot, summoned: main.state === 'needs' });
  const { drawing, pointer, stateLabel } = useStanding({ id: main.id, state: main.state, look: useMainLook(), aloft, gesture });
  const label = title ? t('chat.container.returnToParent.titleNamed', { title }) : t('chat.container.returnToParent.title');
  return (
    <div ref={slotRef} style={BEHIND_STYLE} className="oc-buddy-slot">
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={`${label}, ${stateLabel}`} onClick={() => openSession(main.id, main.directory)} className={BUTTON_CLASS} {...pointer}>
            {drawing}
            {isNamed ? <BuddyName name={t('sessions.sidebar.session.leadMark')} /> : null}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={6}>{label}</TooltipContent>
      </Tooltip>
    </div>
  );
};

type Props = {
  session: SessionRef;
  main: MainAgent;
  gesture: Gesture | null;
  isNamed: boolean;
  look: DressedLook | null;
  keptSpot: KeptSpot;
  chat: HTMLElement | null;
  size: string;
  tight: string | undefined;
  children?: React.ReactNode;
};

export const OwnBuddies: React.FC<Props> = ({ session, main, gesture, isNamed, look, keptSpot, chat, size, tight, children }) => {
  const inSubagent = session.id !== main.id;
  const mainProps = { main, gesture, isNamed, keptSpot };
  return (
    <div
      data-own-buddies={size}
      data-with-main={inSubagent ? '' : undefined}
      data-buddies-tight={tight}
      className="flex items-end gap-[calc(var(--size)/5)] ps-3"
    >
      {inSubagent ? <MainBuddyBehind key={main.id} {...mainProps} /> : <PickableBuddy key={main.id} {...mainProps} chat={chat} />}
      {inSubagent && look ? <SubagentBuddy key={session.id} session={session} look={look} /> : null}
      {children}
    </div>
  );
};
