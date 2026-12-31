import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { openSubagentsPanel } from '@/components/chat/subagents/panel';
import { useShownSession } from '@/components/chat/column/useShownSession';
import { registerFloatingPanelClearanceReader } from '@/components/chat/composer/state/composerInsetReaders';
import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { usePetsShown } from '@/hooks/usePetsShown';
import { usePetMail } from '@/hooks/usePetMail';
import { usePetPlacement } from '@/hooks/usePetPlacement';
import { useLaptopThrow } from '@/hooks/useLaptopThrow';
import { useOwnPetState } from '@/hooks/useOwnPetState';
import { useShownAfter } from '@/hooks/useShownAfter';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { BackgroundLaptops } from './BackgroundLaptops';
import { Pet } from './Pet';
import { CHEER_MS } from './petState';
import { FinishedAgents } from './FinishedAgents';
import { OwnPets } from './OwnPets';
import { gestureOf, towardOf } from './swarmMail';
import type { KeptSpot } from './throwable';
import { usePetTeam, type PetStages } from './usePetTeam';
import { useLaptops } from './useLaptops';

const SIZE_PX = { small: 28, medium: 36, large: 48 } as const;
const SHOWN = 6;
const SHOWN_NARROW = 3;
const LAPTOPS = 3;
const LAPTOPS_NARROW = 1;
const COUNT_PX = 32;
const STATUS_NEEDS_PX = 360;
const PROPS_AWAY_MS = 1_150;

type Props = { keptStages: React.RefObject<PetStages>; keptSpot: KeptSpot; onHoldLaptop: (isHeld: boolean) => void };

const PetRow: React.FC<Props> = ({ keptStages, keptSpot, onHoldLaptop }) => {
  const { t } = useI18n();
  const { session } = useShownSession();
  const { room, chat, textColumnRef } = usePetPlacement();
  const { root, ownLook, pets: shown, overflow, finished, swarmUnreadable, mail: arrived, dismiss } = usePetTeam(
    session.sessionId, session.directory, keptStages, room?.narrow ? SHOWN_NARROW : SHOWN,
  );
  const laptopsInFront = room?.narrow ? LAPTOPS_NARROW : LAPTOPS;
  const laptops = useLaptops(session.sessionId, laptopsInFront);
  const mainKind = useUIStore((state) => state.mainPetKind);
  const throwerKind = session.sessionId === root.id ? mainKind : ownLook?.kind ?? mainKind;
  const { released, act, onThrow } = useLaptopThrow([...laptops.shown, ...laptops.hidden], session.sessionId, throwerKind);
  const leadState = useOwnPetState(root.id ?? '', root.directory, false);
  const { layerRef, mail, phase } = usePetMail(root.id, arrived, root.id ? [{ id: root.id, state: leadState }, ...shown] : shown);
  const isSwarmFinished = shown.some(({ cheersWithSwarm }) => cheersWithSwarm);
  const isCheerTime = useShownAfter(isSwarmFinished, PROPS_AWAY_MS);
  const isCheerOver = useShownAfter(isCheerTime, CHEER_MS);
  const size = useUIStore((state) => state.petSize);
  const position = useUIStore((state) => state.petPosition);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [watched, setWatched] = React.useState(() => ({ rootId: root.id, since: Date.now() }));
  if (watched.rootId !== root.id) setWatched({ rootId: root.id, since: Date.now() });
  const reducedMotion = useReducedMotion();

  const beside = position !== 'composer' && room?.beside === true;
  const hasFinished = finished.length > 0;
  const onComposer = (beside ? 0 : shown.length) + (hasFinished ? 1 : 0);
  const rowWidth = onComposer * SIZE_PX[size] * 1.5 + (!beside && overflow > 0 ? COUNT_PX : 0);
  const laptopsWidth = laptops.shown.length > 0 ? SIZE_PX[size] * (laptops.shown.length * 0.75 + 0.25 + (laptops.hidden.length > 0 ? 0.6 : 0)) : 0;
  const ownWidth = SIZE_PX[size] * (session.sessionId === root.id ? 1.6 : 2.5) + laptopsWidth;
  const isCrowded = room !== null && room.width - rowWidth - ownWidth < STATUS_NEEDS_PX;
  const tight = isCrowded ? size : undefined;
  const shownIds = shown.map(({ id }) => id);
  const order = shownIds.join(' ');
  const leadId = root.id ?? '';
  const orderedIds = beside ? [...shownIds, leadId] : [leadId, ...shownIds];
  const leadCheer = isSwarmFinished && !isCheerOver ? { act: isCheerTime ? 'catch' : 'look', toward: towardOf(orderedIds, leadId, shownIds) } as const : null;
  const isNamed = shown.some(({ memberName }) => memberName !== null);
  // SAFETY: CSS custom properties are valid inline styles; React's type lists only standard ones.
  const sized = { '--size': `${SIZE_PX[size]}px` } as React.CSSProperties;
  const aboveComposer = { ...sized, transform: 'translateY(calc(-1 * var(--chat-floating-panel-clearance, 0px)))' };
  const hasLedge = room !== null && root.id !== null;
  const rowClass = cn('pointer-events-none absolute inset-x-0 bottom-full z-[1]', hasLedge && 'oc-on-ledge');
  const home = hasFinished ? (
    <FinishedAgents key={root.id} finished={finished} directory={root.directory} chat={chat} dimmed={shown.length === 0} />
  ) : null;

  return (
    <>
      <div ref={textColumnRef} aria-hidden className="chat-message-column pointer-events-none h-0" />
      {hasLedge ? (
        <div ref={registerFloatingPanelClearanceReader} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full z-[-1]" style={aboveComposer}>
          <div className="chat-input-column"><div className="oc-pets-ledge" /></div>
        </div>
      ) : null}
      {room && root.id && session.sessionId ? (
        <div ref={registerFloatingPanelClearanceReader} className={rowClass} style={aboveComposer} data-pets-stand="">
          <div className="chat-input-column">
            <OwnPets
              session={{ id: session.sessionId, directory: session.directory }}
              main={{ id: root.id, directory: root.directory, state: leadState }}
              gesture={gestureOf(mail, phase, root.id, orderedIds) ?? leadCheer}
              isNamed={isNamed}
              look={ownLook}
              hands={{ act, onThrow, onHold: onHoldLaptop }}
              keptSpot={keptSpot}
              chat={chat}
              size={size}
              tight={tight}
            >
              <BackgroundLaptops
                key={session.sessionId}
                {...laptops}
                session={{ id: session.sessionId, directory: session.directory }}
                chat={chat}
                size={SIZE_PX[size]}
                front={laptopsInFront}
                kind={throwerKind}
                released={released}
              />
            </OwnPets>
          </div>
        </div>
      ) : null}
      {room && beside && home ? (
        <div ref={registerFloatingPanelClearanceReader} className={rowClass} style={aboveComposer}>
          <div className="chat-input-column">
            <div className="flex justify-end pe-5">{home}</div>
          </div>
        </div>
      ) : null}
      {room && (shown.length > 0 || swarmUnreadable || (home && !beside)) ? (
        <div
          ref={registerFloatingPanelClearanceReader}
          className={beside ? 'pointer-events-none absolute bottom-full inset-s-3.5 mb-3.5' : rowClass}
          style={beside ? sized : aboveComposer}
          data-pets-stand=""
        >
          <div className={beside ? undefined : 'chat-input-column'}>
            <div
              role="group"
              aria-label={t('chat.pets.group')}
              data-agent-pets={beside ? 'beside' : 'composer'}
              data-pets-named={isNamed ? '' : undefined}
              className={cn('flex', beside ? 'flex-col items-start gap-2.5' : 'items-end justify-end gap-[calc(var(--size)/2)] pe-5')}
            >
              {beside ? null : home}
              {swarmUnreadable ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span role="img" tabIndex={0} aria-label={t('chat.pets.swarmUnreadable')} className="pointer-events-auto mb-1.5 rounded text-[var(--status-warning)]">
                      <Icon name="alert" className="size-3.5" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" sideOffset={6}>{t('chat.pets.swarmUnreadable')}</TooltipContent>
                </Tooltip>
              ) : null}
              {overflow > 0 && root.directory ? (
                <button
                  type="button"
                  onClick={() => root.directory && openSubagentsPanel(root.directory)}
                  aria-label={t('chat.pets.more', { count: overflow })}
                  className="pointer-events-auto mb-1 rounded px-1 typography-meta tabular-nums text-muted-foreground hover:text-foreground"
                >
                  <span dir="ltr">{`+${overflow}`}</span>
                </button>
              ) : null}
              {shown.map((pet) => (
                <motion.div key={`${root.id}:${pet.id}`} layout={reducedMotion ? false : 'position'} layoutDependency={order} transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}>
                  <Pet
                    pet={pet}
                    gesture={gestureOf(mail, phase, pet.id, orderedIds)}
                    waitsToward={towardOf(orderedIds, pet.id, pet.waitsForIds)}
                    isCheerTime={isCheerTime}
                    dropsIn={pet.created > watched.since}
                    directory={root.directory}
                    beside={beside}
                    named={beside && room.names}
                    chat={chat}
                    composerHeight={room.composerHeight}
                    open={openId === pet.id}
                    onOpenChange={setOpenId}
                    onGone={dismiss}
                  />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      <div ref={layerRef} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full z-[1] h-0" />
    </>
  );
};

export const AgentPets: React.FC<Props> = (props) => {
  return usePetsShown() ? <PetRow {...props} /> : null;
};
