import React from 'react';
import { Popover } from '@base-ui/react/popover';

import { useOpenChildSession } from '@/components/chat/work-status/useOpenChildSession';
import { subagentElapsedMs } from '@/components/chat/work-status/useSubagentRows';
import { formatSessionActivityDuration } from '@/components/session/sessionActivityDurationFormat';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { useBuddyStage } from '@/hooks/useBuddyStage';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { BuddyBubble } from './BuddyBubble';
import { BuddyPopup } from './BuddyPopup';
import { peekSink } from './drawing/bodies';
import type { FinishedBuddy } from './useBuddyTeam';

type Styles = React.CSSProperties & Record<`--${string}`, string>;

const LINE_STYLE: Styles = { '--size': '24px' };

const useTitle = () => {
  const { t } = useI18n();
  return ({ row }: FinishedBuddy): string => row.child.title?.trim() || t('chat.workStatus.subagent.untitled');
};

const PeekingBuddy: React.FC<{ buddy: FinishedBuddy; hovered: boolean }> = ({ buddy: { look, hasFailed }, hovered }) => {
  const paused = React.useContext(ClockPausedContext);
  const { hostRef } = useBuddyStage({ look, state: hasFailed ? 'failed' : 'rest', hovered: hasFailed && hovered, watching: false });
  const style: Styles = { '--sink': `calc(var(--size) * ${peekSink(look.kind).toFixed(3)})` };
  return (
    <span aria-hidden className={cn('oc-buddy-nook', hasFailed ? 'oc-buddy-lying' : 'oc-buddy-peeking')} style={style}>
      <span ref={hostRef} data-paused={paused ? '' : undefined} />
    </span>
  );
};

const FinishedLine: React.FC<{ buddy: FinishedBuddy; title: string; autoFocus: boolean; onRead: () => void }> = ({ buddy, title, autoFocus, onRead }) => {
  const { t } = useI18n();
  const { hostRef } = useBuddyStage({ look: buddy.look, state: buddy.hasFailed ? 'failed' : 'rest', hovered: false, watching: false });
  return (
    <button type="button" autoFocus={autoFocus} onClick={onRead} style={LINE_STYLE} className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2 text-start typography-meta hover:bg-interactive-hover">
      <span ref={hostRef} aria-hidden />
      <span dir="auto" className="min-w-0 flex-1 truncate text-foreground">{title}</span>
      <span className={cn('shrink-0 typography-micro tabular-nums', buddy.hasFailed ? 'text-[var(--status-error)]' : 'text-muted-foreground')}>
        {buddy.hasFailed ? t('chat.workStatus.subagent.failed') : formatSessionActivityDuration(subagentElapsedMs(buddy.row.child), t)}
      </span>
    </button>
  );
};

type Props = {
  finished: readonly FinishedBuddy[];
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
  const peeker = finished.find(({ hasFailed }) => !hasFailed) ?? finished[0];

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
        aria-label={t('chat.buddies.finishedCount', { count: finished.length })}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        className={cn(
          'oc-buddy-home pointer-events-auto flex items-end gap-2 rounded-lg outline-none transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]',
          dimmed && !open && 'opacity-60',
        )}
      >
        <span className="pb-0.5 typography-micro tabular-nums text-muted-foreground">{finished.length}</span>
        <span ref={peekerRef}>
          <PeekingBuddy key={`${peeker.id}:${peeker.hasFailed}`} buddy={peeker} hovered={hovered} />
        </span>
      </Popover.Trigger>
      <BuddyPopup label={t('chat.buddies.finished')} chat={chat} anchor={peekerRef} sideOffset={18}>
        {read ? (
          <BuddyBubble
            buddy={read}
            state={read.hasFailed ? 'failed' : 'done'}
            title={titleOf(read)}
            directory={sessionReadDirectory(read.id, read.row.child.directory) || directory}
            openSideChat={openSideChat}
            onLeave={() => setOpen(false)}
            onBack={() => setReading(false)}
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <h3 className="typography-ui-label font-semibold leading-5">{t('chat.buddies.finished')}</h3>
              <span className="typography-micro tabular-nums text-muted-foreground">{finished.length}</span>
            </div>
            <ScrollableOverlay outerClassName="overlay-scrollbar-wrapper--no-gutter -mx-2 mt-1.5 max-h-[190px] w-auto" disableHorizontal>
              {finished.map((buddy) => (
                <FinishedLine
                  key={`${buddy.id}:${buddy.hasFailed}`}
                  buddy={buddy}
                  title={titleOf(buddy)}
                  autoFocus={buddy.id === readId}
                  onRead={() => { setReadId(buddy.id); setReading(true); }}
                />
              ))}
            </ScrollableOverlay>
          </>
        )}
      </BuddyPopup>
    </Popover.Root>
  );
};
