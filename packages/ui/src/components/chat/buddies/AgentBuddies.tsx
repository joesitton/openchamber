import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { openSubagentsPanel } from '@/components/chat/subagents/panel';
import { useShownSession } from '@/components/chat/column/useShownSession';
import { registerFloatingPanelClearanceReader } from '@/components/chat/composer/state/composerInsetReaders';
import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useBuddiesShown } from '@/hooks/useBuddiesShown';
import { useBuddyMail } from '@/hooks/useBuddyMail';
import { useBuddyPlacement } from '@/hooks/useBuddyPlacement';
import { useOwnBuddyState } from '@/hooks/useOwnBuddyState';
import { useShownAfter } from '@/hooks/useShownAfter';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { BackgroundLaptops } from './BackgroundLaptops';
import { Buddy } from './Buddy';
import { CHEER_MS } from './buddyState';
import { FinishedAgents } from './FinishedAgents';
import { OwnBuddies } from './OwnBuddies';
import { gestureOf, towardOf } from './swarmMail';
import type { KeptSpot } from './throwable';
import { useBuddyTeam, type BuddyStages } from './useBuddyTeam';
import { useLaptops } from './useLaptops';

const SIZE_PX = { small: 28, medium: 36, large: 48 } as const;
const SHOWN = 6;
const SHOWN_NARROW = 3;
const LAPTOPS = 3;
const LAPTOPS_NARROW = 1;
const COUNT_PX = 32;
const PILL_NEEDS_PX = 360;
const SCROLL_PILL_HALF_PX = 36;
const PROPS_AWAY_MS = 1_150;

type Props = { keptStages: React.RefObject<BuddyStages>; keptSpot: KeptSpot };

const BuddyRow: React.FC<Props> = ({ keptStages, keptSpot }) => {
  const { t } = useI18n();
  const { session } = useShownSession();
  const { room, chat, textColumnRef } = useBuddyPlacement();
  const { root, ownLook, buddies: shown, overflow, finished, swarmUnreadable, mail: arrived, dismiss } = useBuddyTeam(
    session.sessionId, session.directory, keptStages, room?.narrow ? SHOWN_NARROW : SHOWN,
  );
  const laptops = useLaptops(session.sessionId, room?.narrow ? LAPTOPS_NARROW : LAPTOPS);
  const leadState = useOwnBuddyState(root.id ?? '', root.directory, false);
  const { layerRef, mail, phase } = useBuddyMail(root.id, arrived, root.id ? [{ id: root.id, state: leadState }, ...shown] : shown);
  const isSwarmFinished = shown.some(({ cheersWithSwarm }) => cheersWithSwarm);
  const isCheerTime = useShownAfter(isSwarmFinished, PROPS_AWAY_MS);
  const isCheerOver = useShownAfter(isCheerTime, CHEER_MS);
  const size = useUIStore((state) => state.buddySize);
  const position = useUIStore((state) => state.buddyPosition);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const reducedMotion = useReducedMotion();

  const beside = position !== 'composer' && room?.beside === true;
  const hasFinished = finished.length > 0;
  const onComposer = (beside ? 0 : shown.length) + (hasFinished ? 1 : 0);
  const rowWidth = onComposer * SIZE_PX[size] * 1.5 + (!beside && overflow > 0 ? COUNT_PX : 0) + (hasFinished ? COUNT_PX : 0);
  const laptopsWidth = laptops.shown.length > 0 ? SIZE_PX[size] * (laptops.shown.length + 0.25) + (laptops.hidden.length > 0 ? COUNT_PX : 0) : 0;
  const ownWidth = SIZE_PX[size] * (session.sessionId === root.id ? 1.6 : 2.5) + laptopsWidth;
  const isCrowded = room !== null && (room.width - rowWidth - ownWidth < PILL_NEEDS_PX || room.width / 2 - SCROLL_PILL_HALF_PX < Math.max(rowWidth, ownWidth));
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
  const home = hasFinished ? (
    <FinishedAgents key={root.id} finished={finished} directory={root.directory} chat={chat} dimmed={shown.length === 0} />
  ) : null;

  return (
    <>
      <div ref={textColumnRef} aria-hidden className="chat-message-column pointer-events-none h-0" />
      {room && root.id && session.sessionId ? (
        <div ref={registerFloatingPanelClearanceReader} className="pointer-events-none absolute inset-x-0 bottom-full" style={aboveComposer} data-buddies-stand="">
          <div className="chat-input-column">
            <OwnBuddies
              session={{ id: session.sessionId, directory: session.directory }}
              main={{ id: root.id, directory: root.directory, state: leadState }}
              gesture={gestureOf(mail, phase, root.id, orderedIds) ?? leadCheer}
              isNamed={isNamed}
              look={ownLook}
              keptSpot={keptSpot}
              chat={chat}
              size={size}
              tight={tight}
            >
              <BackgroundLaptops {...laptops} session={{ id: session.sessionId, directory: session.directory }} chat={chat} />
            </OwnBuddies>
          </div>
        </div>
      ) : null}
      {room && beside && home ? (
        <div ref={registerFloatingPanelClearanceReader} className="pointer-events-none absolute inset-x-0 bottom-full" style={aboveComposer}>
          <div className="chat-input-column">
            <div className="flex justify-end pe-5">{home}</div>
          </div>
        </div>
      ) : null}
      {room && (shown.length > 0 || swarmUnreadable || (home && !beside)) ? (
        <div
          ref={registerFloatingPanelClearanceReader}
          className={cn('pointer-events-none absolute bottom-full', beside ? 'inset-s-3.5 mb-3.5' : 'inset-x-0')}
          style={beside ? sized : aboveComposer}
          data-buddies-stand=""
        >
          <div className={beside ? undefined : 'chat-input-column'}>
            <div
              role="group"
              aria-label={t('chat.buddies.group')}
              data-agent-buddies={beside ? 'beside' : 'composer'}
              data-buddies-named={isNamed ? '' : undefined}
              className={cn('flex', beside ? 'flex-col items-start gap-2.5' : 'items-end justify-end gap-[calc(var(--size)/2)] pe-5')}
            >
              {beside ? null : home}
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
                    gesture={gestureOf(mail, phase, buddy.id, orderedIds)}
                    waitsToward={towardOf(orderedIds, buddy.id, buddy.waitsForIds)}
                    isCheerTime={isCheerTime}
                    directory={root.directory}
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
      <div ref={layerRef} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full h-0" />
    </>
  );
};

export const AgentBuddies: React.FC<Props> = (props) => {
  return useBuddiesShown() ? <BuddyRow {...props} /> : null;
};
