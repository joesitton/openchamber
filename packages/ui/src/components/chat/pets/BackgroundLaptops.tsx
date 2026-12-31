import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useLaptopMoves, usePreparedLaptops } from '@/hooks/useLaptopMoves';
import { useLaptopPicture } from '@/hooks/useLaptopPicture';
import type { Release, useLaptopThrow } from '@/hooks/useLaptopThrow';
import { usePetDeparture } from '@/hooks/usePetDeparture';
import { useWaitingPhase } from '@/hooks/useDurationTicker';
import { useStopShells } from '@/hooks/useStopShells';
import { useI18n } from '@/lib/i18n';
import { PetPopup } from './PetPopup';
import { LaptopDetails } from './LaptopDetails';
import type { ModelKind } from './model/clips';
import { CLEARS_S, LAPTOP_CLIPS, placeInRow, TUCKED, type LaptopFace } from './model/laptopMoves';
import { layerOf } from './player/laptopRow';
import { RESULT_KEYS, resultOf, type Laptop, type useLaptops } from './useLaptops';

type Styles = React.CSSProperties & Record<`--${string}`, string | number>;
type SessionRef = { id: string; directory: string | null };

const RESULT_STAYS_MS = 2_600;
const POPUP_OFFSET_PX = 26;
const BUTTON_CLASS = 'pointer-events-auto outline-none focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]';

type LaptopProps = {
  laptop: Laptop;
  place: number;
  front: number;
  size: number;
  release: Release | null;
  thrower: { id: string; kind: ModelKind };
  fromSubagent: boolean;
  chat: HTMLElement | null;
  stopping: boolean;
  onStop: () => void;
  onLanded: (id: string) => void;
  onGone: (id: string) => void;
  onOpenRest: () => void;
};

const BackgroundLaptop: React.FC<LaptopProps> = ({
  laptop, place, front, size, release, thrower, fromSubagent, chat, stopping, onStop, onLanded, onGone, onOpenRest,
}) => {
  const { t } = useI18n();
  const { shell: { id, title, command }, end, arrives } = laptop;
  const isTucked = place >= front;
  const [open, setOpen] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const result = end ? resultOf(end) : null;
  const stay = result === 'stopped' ? 0 : RESULT_STAYS_MS;
  const leaving = usePetDeparture(result && !open && !hovered && !arrives ? stay : null, React.useCallback(() => onGone(id), [id, onGone]), CLEARS_S * 1000);
  const face: LaptopFace = result === 'good' || result === 'bad' ? result : 'terminal';
  const canvasRef = useLaptopPicture(face, size, useWaitingPhase(!end, LAPTOP_CLIPS.terminal.frames));
  const buttonRef = useLaptopMoves({ id, arrives, leaving, release, place, front, size, face, thrower, onLanded });
  const name = title?.trim() || command;
  const style: Styles = { '--place': placeInRow(place, front), zIndex: layerOf(place, front) };
  return (
    <Popover.Root open={open && !isTucked} modal={false} onOpenChange={(next) => (isTucked ? onOpenRest() : setOpen(next))}>
      <Popover.Trigger
        ref={buttonRef}
        data-laptop={result ?? 'running'}
        data-tucked={isTucked ? '' : undefined}
        data-away={arrives || leaving ? '' : undefined}
        tabIndex={isTucked ? -1 : 0}
        aria-hidden={isTucked}
        aria-label={`${name}, ${t(result ? RESULT_KEYS[result] : 'chat.pets.state.working')}`}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={(event) => setHovered(event.currentTarget.matches(':focus-visible'))}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered(true)}
        onBlur={(event) => setHovered(event.currentTarget.matches(':hover'))}
        style={style}
        className={`oc-laptop ${BUTTON_CLASS}`}
      >
        <canvas ref={canvasRef} aria-hidden />
      </Popover.Trigger>
      <PetPopup label={name} chat={chat} sideOffset={POPUP_OFFSET_PX}>
        <LaptopDetails laptop={laptop} fromSubagent={fromSubagent} stopping={stopping} onStop={onStop} withOutput />
      </PetPopup>
    </Popover.Root>
  );
};

type Props = ReturnType<typeof useLaptops> & {
  session: SessionRef;
  chat: HTMLElement | null;
  size: number;
  front: number;
  kind: ModelKind;
  released: ReturnType<typeof useLaptopThrow>['released'];
};

export const BackgroundLaptops: React.FC<Props> = ({ shown, hidden, remove, land, session, chat, size, front, kind, released }) => {
  const { t } = useI18n();
  const { stoppingIds, stop } = useStopShells(session.id, session.directory ?? undefined);
  const [isListOpen, setListOpen] = React.useState(false);
  const openRest = React.useCallback(() => setListOpen(true), []);
  if (isListOpen && hidden.length === 0) setListOpen(false);
  usePreparedLaptops(size);

  const drawn = [...shown, ...hidden.slice(0, TUCKED)];
  const propsOf = (laptop: Laptop) => ({
    laptop,
    fromSubagent: laptop.shell.sessionID !== session.id,
    stopping: stoppingIds.has(laptop.shell.id),
    onStop: () => stop([laptop.shell]),
  });
  const style: Styles = { '--last-place': placeInRow(front - 1, front), '--tucked': Math.min(hidden.length, TUCKED) };
  return (
    <div
      role={drawn.length > 0 ? 'group' : undefined}
      aria-label={drawn.length > 0 ? t('chat.backgroundShells.aria') : undefined}
      data-laptops={shown.length}
      data-laptops-folded={hidden.length > 0 ? '' : undefined}
      style={style}
      className="oc-laptops"
    >
      {drawn.map((laptop, place) => (
        <BackgroundLaptop
          key={laptop.shell.id}
          {...propsOf(laptop)}
          place={place}
          front={front}
          size={size}
          release={released.get(laptop.shell.id) ?? null}
          thrower={{ id: session.id, kind }}
          chat={chat}
          onLanded={land}
          onGone={remove}
          onOpenRest={openRest}
        />
      ))}
      {hidden.length > 0 ? (
        <Popover.Root open={isListOpen} modal={false} onOpenChange={setListOpen}>
          <Popover.Trigger aria-label={t('chat.backgroundShells.count', { count: hidden.length })} className={`oc-pet-count oc-laptops-more ${BUTTON_CLASS}`}>
            <span dir="ltr">{`+${hidden.length}`}</span>
          </Popover.Trigger>
          <PetPopup label={t('chat.backgroundShells.aria')} chat={chat} sideOffset={POPUP_OFFSET_PX}>
            <div className="max-h-[45dvh] divide-y divide-border overflow-y-auto rounded-[inherit]">
              {hidden.map((laptop) => <LaptopDetails key={laptop.shell.id} {...propsOf(laptop)} withOutput={false} />)}
            </div>
          </PetPopup>
        </Popover.Root>
      ) : null}
    </div>
  );
};
