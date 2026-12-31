import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { usePetDeparture } from '@/hooks/usePetDeparture';
import { useWaitingPhase } from '@/hooks/useDurationTicker';
import { useStopShells } from '@/hooks/useStopShells';
import { useI18n } from '@/lib/i18n';
import { PetPopup } from './PetPopup';
import { LaptopDetails } from './LaptopDetails';
import { RESULT_KEYS, resultOf, type Laptop, type useLaptops } from './useLaptops';

type Styles = React.CSSProperties & Record<`--${string}`, string | number>;
type SessionRef = { id: string; directory: string | null };

const RESULT_STAYS_MS = 2_600;
const CLOSE_AND_FALL_MS = 950;
const LINE_WIDTHS = [12, 8, 14, 6, 11, 9, 13, 7];
const LINE_HEIGHT = 2.6;
const POPUP_OFFSET_PX = 26;
const BUTTON_CLASS = 'pointer-events-auto outline-none focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]';

const LaptopDrawing: React.FC<{ running: boolean }> = ({ running }) => {
  const scrolled = useWaitingPhase(running, LINE_WIDTHS.length) * LINE_HEIGHT;
  return (
    <svg viewBox="0 0 30 22" aria-hidden>
      <path className="deck" d="M4.6 17h20.8l2.6 3.2c.3.5 0 .8-.5.8h-25c-.5 0-.8-.3-.5-.8z" />
      <g className="lid">
        <rect className="shell" x="4" y="1" width="22" height="16.4" rx="1.8" />
        <svg x="5.6" y="2.6" width="18.8" height="13.2" viewBox="5.6 2.6 18.8 13.2">
          <rect className="screen" x="5.6" y="2.6" width="18.8" height="13.2" />
          <g className="lines" style={{ transform: `translateY(-${scrolled.toFixed(1)}px)` }}>
            {[...LINE_WIDTHS, ...LINE_WIDTHS].map((width, index) => (
              <rect key={index} className={index % 4 ? undefined : 'prompt'} x="7" y={4.5 + index * LINE_HEIGHT} width={width} height="1.3" rx=".5" />
            ))}
          </g>
          <rect className="result" x="5.6" y="2.6" width="18.8" height="13.2" />
          <path className="tick" d="M11.6 9.4l2.4 2.5 4.6-5" />
          <path className="cross" d="M12.2 6.4l5.6 5.6m0-5.6l-5.6 5.6" />
        </svg>
      </g>
    </svg>
  );
};

type LaptopProps = {
  laptop: Laptop;
  place: number;
  fromSubagent: boolean;
  chat: HTMLElement | null;
  stopping: boolean;
  onStop: () => void;
  onLanded: (id: string) => void;
  onGone: (id: string) => void;
};

const BackgroundLaptop: React.FC<LaptopProps> = ({ laptop, place, fromSubagent, chat, stopping, onStop, onLanded, onGone }) => {
  const { t } = useI18n();
  const { shell: { id, title, command }, end, arrives } = laptop;
  const [open, setOpen] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const result = end ? resultOf(end) : null;
  const stay = result === 'stopped' ? 0 : RESULT_STAYS_MS;
  const leaving = usePetDeparture(result && !open && !hovered ? stay : null, React.useCallback(() => onGone(id), [id, onGone]), CLOSE_AND_FALL_MS);
  const name = title?.trim() || command;
  const style: Styles = { '--place': place };
  return (
    <Popover.Root open={open} modal={false} onOpenChange={setOpen}>
      <Popover.Trigger
        data-laptop={result ?? 'running'}
        data-arrives={arrives ? '' : undefined}
        onAnimationEnd={() => arrives && onLanded(id)}
        data-leaving={leaving ? '' : undefined}
        aria-label={`${name}, ${t(result ? RESULT_KEYS[result] : 'chat.pets.state.working')}`}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={(event) => setHovered(event.currentTarget.matches(':focus-visible'))}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered(true)}
        onBlur={(event) => setHovered(event.currentTarget.matches(':hover'))}
        style={style}
        className={`oc-laptop ${BUTTON_CLASS}`}
      >
        <LaptopDrawing running={!end} />
      </Popover.Trigger>
      <PetPopup label={name} chat={chat} sideOffset={POPUP_OFFSET_PX}>
        <LaptopDetails laptop={laptop} fromSubagent={fromSubagent} stopping={stopping} onStop={onStop} withOutput />
      </PetPopup>
    </Popover.Root>
  );
};

type Props = ReturnType<typeof useLaptops> & { session: SessionRef; chat: HTMLElement | null };

export const BackgroundLaptops: React.FC<Props> = ({ shown, hidden, remove, land, session, chat }) => {
  const { t } = useI18n();
  const { stoppingIds, stop } = useStopShells(session.id, session.directory ?? undefined);
  if (shown.length === 0) return null;
  const propsOf = (laptop: Laptop) => ({
    laptop,
    fromSubagent: laptop.shell.sessionID !== session.id,
    stopping: stoppingIds.has(laptop.shell.id),
    onStop: () => stop([laptop.shell]),
  });
  return (
    <div
      role="group"
      aria-label={t('chat.backgroundShells.aria')}
      data-laptops={shown.length}
      data-laptops-folded={hidden.length > 0 ? '' : undefined}
      className="ms-[calc(var(--size)/4)] flex items-end gap-[calc(var(--size)/5)]"
    >
      {shown.map((laptop, index) => (
        <BackgroundLaptop key={laptop.shell.id} {...propsOf(laptop)} place={index + 1} chat={chat} onLanded={land} onGone={remove} />
      ))}
      {hidden.length > 0 ? (
        <Popover.Root modal={false}>
          <Popover.Trigger
            aria-label={t('chat.backgroundShells.count', { count: hidden.length })}
            className={`mb-0.5 rounded px-0.5 typography-meta tabular-nums text-muted-foreground hover:text-foreground ${BUTTON_CLASS}`}
          >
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
