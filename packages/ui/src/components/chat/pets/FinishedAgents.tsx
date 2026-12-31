import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useOpenChildSession } from '@/components/chat/work-status/useOpenChildSession';
import { subagentElapsedMs } from '@/components/chat/work-status/useSubagentRows';
import { formatSessionActivityDuration } from '@/components/session/sessionActivityDurationFormat';
import { SessionCardPlanLine } from '@/components/session-card/SessionCard';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { usePetStage } from '@/hooks/usePetStage';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { PetBubble } from './PetBubble';
import { PetCard, PetCardTitle } from './PetCard';
import { PetPopup } from './PetPopup';
import { eyeLevel } from './model/clips';
import { sinkBelowEdge } from './player/stage';
import type { FinishedPet } from './usePetTeam';

type Styles = React.CSSProperties & Record<`--${string}`, string>;

const LINE_STYLE: Styles = { '--size': '24px' };
const ENDING_KEYS = {
  failed: 'chat.workStatus.subagent.failed',
  stopped: 'chat.workflow.agent.stopped',
  idle: 'chat.pets.state.idle',
} as const;

const useTitle = () => {
  const { t } = useI18n();
  return ({ row }: FinishedPet): string => row.child.title?.trim() || t('chat.workStatus.subagent.untitled');
};

const PeekingPet: React.FC<{ pet: FinishedPet; hovered: boolean; open: boolean }> = ({ pet: { look, ending }, hovered, open }) => {
  const paused = React.useContext(ClockPausedContext);
  const hasFailed = ending === 'failed';
  const { hostRef } = usePetStage({ look, state: hasFailed ? 'failed' : 'rest', hovered: hasFailed && hovered, watching: false, still: !hovered && !open });
  const style: Styles = { '--sink': `calc(var(--size) * ${sinkBelowEdge(eyeLevel(look.kind)).toFixed(3)})` };
  return (
    <span aria-hidden className={cn('oc-pet-nook', hasFailed ? 'oc-pet-lying' : 'oc-pet-peeking')} style={style}>
      <span ref={hostRef} data-paused={paused ? '' : undefined} />
    </span>
  );
};

const FinishedLine: React.FC<{ pet: FinishedPet; title: string; autoFocus: boolean; onRead: () => void }> = ({ pet, title, autoFocus, onRead }) => {
  const { t } = useI18n();
  const { look, ending, row } = pet;
  const { hostRef } = usePetStage({ look, state: ending === 'failed' ? 'failed' : 'rest', hovered: false, watching: false, still: true });
  return (
    <button type="button" autoFocus={autoFocus} onClick={onRead} style={LINE_STYLE} className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2 text-start typography-meta hover:bg-interactive-hover">
      <span ref={hostRef} aria-hidden />
      <span dir="auto" className="min-w-0 flex-1 truncate text-foreground">{title}</span>
      <span className={cn('shrink-0 typography-micro tabular-nums', ending === 'failed' ? 'text-[var(--status-error)]' : 'text-muted-foreground')}>
        {ending === 'succeeded' ? formatSessionActivityDuration(subagentElapsedMs(row.child), t) : t(ENDING_KEYS[ending])}
      </span>
    </button>
  );
};

type Props = {
  finished: readonly FinishedPet[];
  directory: string | null;
  chat: HTMLElement | null;
  dimmed: boolean;
};

export const FinishedAgents: React.FC<Props> = ({ finished, directory, chat, dimmed }) => {
  const { t } = useI18n();
  const titleOf = useTitle();
  const openSideChat = useOpenChildSession(directory);
  const peekerRef = React.useRef<HTMLSpanElement>(null);
  const [open, setOpen] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const [reading, setReading] = React.useState(false);
  const [readId, setReadId] = React.useState<string | null>(null);
  const read = reading ? finished.find(({ id }) => id === readId) : undefined;
  const readDirectory = read ? sessionReadDirectory(read.id, read.row.child.directory) || directory : null;
  const peeker = finished.find(({ ending }) => ending === 'succeeded') ?? finished[0];

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setReading(false);
    setReadId(null);
  };

  return (
    <Popover.Root open={open} modal={false} onOpenChange={changeOpen}>
      <Popover.Trigger
        data-finished-agents={finished.length}
        aria-label={t('chat.pets.finishedCount', { count: finished.length })}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        className={cn(
          'oc-pet-home pointer-events-auto flex items-end gap-2 rounded-lg outline-none transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]',
          dimmed && !open && 'opacity-60',
        )}
      >
        <span className="pb-0.5 typography-micro tabular-nums text-muted-foreground">{finished.length}</span>
        <span ref={peekerRef}>
          <PeekingPet key={`${peeker.id}:${peeker.ending}`} pet={peeker} hovered={hovered} open={open} />
        </span>
      </Popover.Trigger>
      <PetPopup label={t('chat.pets.finished')} chat={chat} anchor={peekerRef} sideOffset={peeker.ending === 'failed' ? 18 : ({ anchor }) => 14 - sinkBelowEdge(eyeLevel(peeker.look.kind)) * anchor.width}>
        {read && readDirectory ? (
          <PetBubble
            pet={read}
            state={read.ending === 'succeeded' ? 'done' : read.ending}
            title={titleOf(read)}
            directory={readDirectory}
            openSideChat={openSideChat}
            onLeave={() => setOpen(false)}
            onBack={() => setReading(false)}
          />
        ) : (
          <PetCard>
            <div className="session-card-head">
              <div className="min-w-0 flex-1"><PetCardTitle>{t('chat.pets.finished')}</PetCardTitle></div>
              <span className="typography-micro tabular-nums text-muted-foreground">{finished.length}</span>
            </div>
            <SessionCardPlanLine plan={null} />
            <ScrollableOverlay outerClassName="overlay-scrollbar-wrapper--no-gutter mx-2 mb-1 mt-1 max-h-[190px] w-auto" className="pb-1" useScrollShadow scrollShadowSize={24} disableHorizontal>
              {finished.map((pet) => (
                <FinishedLine
                  key={`${pet.id}:${pet.ending}`}
                  pet={pet}
                  title={titleOf(pet)}
                  autoFocus={pet.id === readId}
                  onRead={() => { setReadId(pet.id); setReading(true); }}
                />
              ))}
            </ScrollableOverlay>
          </PetCard>
        )}
      </PetPopup>
    </Popover.Root>
  );
};
