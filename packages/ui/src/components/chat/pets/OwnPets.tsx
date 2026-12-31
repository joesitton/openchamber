import React from 'react';
import { flushSync } from 'react-dom';
import { Popover } from '@base-ui/react/popover';

import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { usePetStage } from '@/hooks/usePetStage';
import { useOwnPetState } from '@/hooks/useOwnPetState';
import { useThrowable } from '@/hooks/useThrowable';
import { useI18n } from '@/lib/i18n';
import { useBtwStore } from '@/stores/useBtwStore';
import { useUIStore } from '@/stores/useUIStore';
import { countActiveSubagents, useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { openContextMenuFromKeyboard } from '@/components/ui/contextMenuKeyboard';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { findBlockingRequestTarget, openBlockingRequestTarget, useSession } from '@/sync/sync-context';
import { HeldLaptop } from './HeldLaptop';
import { MainAgentCard } from './MainAgentCard';
import { PET_COATS, type PetState, type DressedLook } from './petState';
import type { ThrowAct } from './player/clipPlan';
import type { ThrowMoment } from './player/stage';
import { PetName } from './PetName';
import { PetPicker } from './PetPicker';
import { PetPopup } from './PetPopup';
import { canGesture, type Gesture } from './swarmMail';
import type { KeptSpot } from './throwable';

type Styles = React.CSSProperties & Record<`--${string}`, string>;
type SessionRef = { id: string; directory: string | null };
type OwnState = PetState | 'rest';
type MainAgent = SessionRef & { state: OwnState };

const BEHIND_STYLE: Styles = { '--size': 'calc(var(--oc-own-size) * 0.72)', '--row-size': 'var(--oc-own-size)' };
const BUTTON_CLASS = 'relative pointer-events-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]';

const labelKeyOf = (state: OwnState) => {
  if (state === 'needs') return 'chat.pets.state.needsYou';
  if (state === 'failed') return 'chat.workStatus.subagent.failed';
  if (state === 'idle') return 'chat.agentStatus.retry';
  return state === 'rest' ? 'chat.pets.state.idle' : 'chat.pets.state.working';
};

const useMainLook = (): DressedLook => {
  const kind = useUIStore((state) => state.mainPetKind);
  const coat = useUIStore((state) => state.mainPetCoat);
  return { kind, coat: PET_COATS.indexOf(coat), hasHat: false };
};

export type LaptopHands = { act: ThrowAct | null; onThrow: (moment: ThrowMoment) => void; onHold: (isHeld: boolean) => void };
type Standing = { id: string; state: OwnState; look: DressedLook; watching?: boolean; aloft?: boolean; gesture?: Gesture | null; helpers?: number; hands?: LaptopHands };

const useStanding = ({ id, state, look, watching = false, aloft = false, gesture = null, helpers, hands }: Standing) => {
  const { t } = useI18n();
  const paused = React.useContext(ClockPausedContext);
  const [pointed, setHovered] = React.useState(false);
  const hovered = pointed || aloft;
  const acted = canGesture(state) ? gesture : null;
  const throwing = hands?.act ?? null;
  const isMotionless = (state === 'rest' || state === 'failed') && !acted && !throwing;
  const { hostRef } = usePetStage({
    look, state: throwing ?? acted?.act ?? state, hovered, watching, helpers, still: isMotionless && !hovered && !watching, scene: id, blinks: true, onThrow: hands?.onThrow,
  });
  return {
    heldLaptop: hands && state === 'term' && !throwing && !aloft ? <HeldLaptop onHold={hands.onHold} /> : null,
    stateLabel: t(labelKeyOf(state)),
    drawing: <span ref={hostRef} aria-hidden data-pet-id={id} data-toward={acted?.toward ?? undefined} data-paused={paused ? '' : undefined} />,
    pointer: {
      'data-own-pet-state': state,
      onPointerEnter: (event: React.PointerEvent) => event.pointerType === 'mouse' && setHovered(true),
      onPointerLeave: (event: React.PointerEvent) => setHovered(event.currentTarget.matches(':focus-visible')),
      onFocus: (event: React.FocusEvent) => event.currentTarget.matches(':focus-visible') && setHovered(true),
      onBlur: (event: React.FocusEvent) => setHovered(event.currentTarget.matches(':hover')),
    },
  };
};

type MainProps = { main: MainAgent; gesture: Gesture | null; isNamed: boolean; keptSpot: KeptSpot };

const showWaitingRequest = ({ id, directory }: SessionRef, chat: HTMLElement | null) => {
  if (!directory) return;
  const sessions = [{ sessionID: id, directory }];
  const target = findBlockingRequestTarget(sessions, 'permission') ?? findBlockingRequestTarget(sessions, 'form');
  if (!target) return;
  flushSync(() => useBtwStore.getState().setPanelState(id, { collapsed: true }));
  openBlockingRequestTarget(target, () => undefined);
  chat?.querySelector<HTMLElement>('[data-floating-panel-root]')?.focus();
};

const MainPet: React.FC<MainProps & { chat: HTMLElement | null; hands: LaptopHands }> = ({ main, gesture, chat, isNamed, keptSpot, hands }) => {
  const { t } = useI18n();
  const [open, setOpen] = React.useState<'card' | 'picker' | null>(null);
  const session = useSession(main.id, main.directory ?? undefined);
  const directory = sessionReadDirectory(main.id, main.directory);
  const needsUser = main.state === 'needs';
  if (needsUser && open === 'card') setOpen(null);
  const { slotRef, aloft } = useThrowable({ kept: keptSpot, summoned: needsUser, onLift: () => setOpen(null) });
  const { drawing, pointer, stateLabel, heldLaptop } = useStanding({ id: main.id, state: main.state, look: useMainLook(), watching: open !== null, aloft, gesture, hands });
  const title = session?.title?.trim() || t('sessions.sidebar.session.untitled');
  const hint = t('chat.pets.change');
  const toggle = (next: boolean) => {
    if (next && needsUser) showWaitingRequest(main, chat);
    else setOpen(next ? 'card' : null);
  };
  return (
    <div ref={slotRef} className="oc-pet-slot">
      <Popover.Root open={open !== null} modal={false} onOpenChange={toggle}>
        <Tooltip open={open === null && !aloft ? undefined : false}>
          <TooltipTrigger asChild>
            <Popover.Trigger
              aria-label={`${title}, ${stateLabel}`}
              aria-description={hint}
              className={BUTTON_CLASS}
              {...pointer}
              onKeyDown={openContextMenuFromKeyboard}
              onContextMenu={(event) => {
                event.preventDefault();
                setOpen('picker');
              }}
            >
              {drawing}
              {isNamed && open === null ? <PetName name={t('sessions.sidebar.session.leadMark')} /> : null}
            </Popover.Trigger>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={6}>{hint}</TooltipContent>
        </Tooltip>
        <PetPopup label={open === 'picker' ? t('chat.pets.pick') : title} chat={chat} sideOffset={18}>
          {open === 'picker' ? <PetPicker /> : null}
          {open === 'card' && session && directory ? <MainAgentCard key={session.id} session={session} directory={directory} onLeave={() => setOpen(null)} /> : null}
        </PetPopup>
      </Popover.Root>
      {heldLaptop}
    </div>
  );
};

const SubagentPet: React.FC<{ session: SessionRef; look: DressedLook; hands: LaptopHands }> = ({ session, look, hands }) => {
  const { t } = useI18n();
  const title = useSession(session.id, session.directory ?? undefined)?.title?.trim() || t('chat.workStatus.subagent.untitled');
  const helpers = useGlobalSessionStatusStore((state) => countActiveSubagents(session.id, state.activeSessionIds));
  const { drawing, pointer, stateLabel, heldLaptop } = useStanding({ id: session.id, state: useOwnPetState(session.id, session.directory, true), look, helpers, hands });
  return (
    <span className="relative">
      <span role="img" aria-label={`${title}, ${stateLabel}`} className="pointer-events-auto" {...pointer}>{drawing}</span>
      {heldLaptop}
    </span>
  );
};

const MainPetBehind: React.FC<MainProps> = ({ main, gesture, isNamed, keptSpot }) => {
  const { t } = useI18n();
  const { openSession } = useChatColumnActions();
  const title = useSession(main.id, main.directory ?? undefined)?.title?.trim();
  const { slotRef, aloft } = useThrowable({ kept: keptSpot, summoned: main.state === 'needs' });
  const { drawing, pointer, stateLabel } = useStanding({ id: main.id, state: main.state, look: useMainLook(), aloft, gesture });
  const label = title ? t('chat.container.returnToParent.titleNamed', { title }) : t('chat.container.returnToParent.title');
  return (
    <div ref={slotRef} style={BEHIND_STYLE} className="oc-pet-slot">
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={`${label}, ${stateLabel}`} onClick={() => openSession(main.id, main.directory)} className={BUTTON_CLASS} {...pointer}>
            {drawing}
            {isNamed ? <PetName name={t('sessions.sidebar.session.leadMark')} /> : null}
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
  hands: LaptopHands;
  keptSpot: KeptSpot;
  chat: HTMLElement | null;
  size: string;
  tight: string | undefined;
  children?: React.ReactNode;
};

export const OwnPets: React.FC<Props> = ({ session, main, gesture, isNamed, look, hands, keptSpot, chat, size, tight, children }) => {
  const inSubagent = session.id !== main.id;
  const mainProps = { main, gesture, isNamed, keptSpot };
  return (
    <div
      data-own-pets={size}
      data-with-main={inSubagent ? '' : undefined}
      data-pets-tight={tight}
      className="flex items-end gap-[calc(var(--size)/5)] ps-3"
    >
      {inSubagent ? <MainPetBehind {...mainProps} /> : <MainPet {...mainProps} chat={chat} hands={hands} />}
      {inSubagent && look ? <SubagentPet key={session.id} session={session} look={look} hands={hands} /> : null}
      {children}
    </div>
  );
};
