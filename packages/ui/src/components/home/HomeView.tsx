import React from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { focusChatInput } from '@/components/chat/composer/editor/dom';
import { WindowsWindowControls } from '@/components/desktop/WindowsWindowControls';
import { Icon } from '@/components/icon/Icon';
import { useSessionPlace } from '@/components/overview/useSessionPlace';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { useDesktopWindowControlsLayout } from '@/hooks/useDesktopWindowControlsLayout';
import { useHomeDismissal } from '@/hooks/useHomeDismissal';
import { useLastWords } from '@/hooks/useLastWords';
import { isChatDirectoryPath } from '@/lib/chatDirectories';
import { guardGuestPageLeave } from '@/lib/guests/page-dirty';
import type { HomeEntry, HomeLook } from '@/lib/home/homeSections';
import { useI18n, type I18nKey } from '@/lib/i18n';
import { isIMECompositionEvent } from '@/lib/ime';
import type { Session } from '@/lib/opencode/model';
import { normalizePath } from '@/lib/pathNormalization';
import { cn } from '@/lib/utils';
import { revealPanelQuestion } from '@/lib/workflows/panel';
import { resolveGlobalSessionDirectory, useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { HomeCard, PullRequestMark, type HomeItemProps } from './HomeCard';
import { HomeChat } from './HomeChat';
import { HomeSessionTime } from './HomeSessionTime';
import { useHomeSections } from './useHomeSections';
import '@/styles/home.css';

const ITEM_SELECTOR = '[data-home-item]';

const DOT_COLOR = {
  asks: 'var(--status-warning)',
  failed: 'var(--status-error)',
  running: 'var(--status-info)',
  waiting: 'var(--status-warning)',
  stopped: 'color-mix(in srgb, var(--foreground) 34%, transparent)',
} satisfies Record<HomeLook, string>;

const SessionRow: React.FC<{ entry: HomeEntry; place: string; opened: boolean } & HomeItemProps> = ({ entry: { session, look, unread, pullRequest }, place, opened, lit, onOpen }) => {
  const { t } = useI18n();
  const showsUnread = look === 'stopped' && unread;
  const color = showsUnread ? 'var(--status-success)' : DOT_COLOR[look];
  return (
    <button
      type="button"
      data-home-item="list"
      data-home-id={session.id}
      data-lit={lit || undefined}
      aria-current={opened || undefined}
      onClick={() => onOpen(session)}
      className="oc-control-focus app-region-no-drag flex w-full min-w-0 shrink-0 items-baseline gap-2.5 rounded-lg px-2.5 py-1 text-start outline-none data-[lit]:bg-interactive-hover aria-[current=true]:bg-interactive-selection"
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span dir="auto" className={cn('truncate oc-ui-start-align typography-ui-label font-medium', look === 'stopped' && !unread && !opened ? 'text-muted-foreground' : 'text-foreground')}>
          {session.title || t('sessions.sidebar.session.untitled')}
        </span>
        <span className="truncate typography-micro text-muted-foreground">
          <bdi>{place}</bdi>
          {' · '}
          <HomeSessionTime session={session} running={look === 'running'} />
          {pullRequest ? <>{' · '}<PullRequestMark state={pullRequest} /></> : null}
          {showsUnread ? <span className="sr-only">{` · ${t('overview.reason.finished')}`}</span> : null}
          {look === 'failed' ? <span className="sr-only">{` · ${t('home.card.failed')}`}</span> : null}
        </span>
      </span>
    </button>
  );
};

const moveFocus = (popup: HTMLElement, key: string): boolean => {
  const items = [...popup.querySelectorAll<HTMLElement>(ITEM_SELECTOR)].filter((item) => !item.closest('[inert]'));
  const column = (name: string) => items.filter((item) => item.dataset.homeItem === name);
  const current = items.find((item) => item === document.activeElement);
  let target: HTMLElement | undefined;
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const step = key === 'ArrowDown' ? 1 : -1;
    if (current?.dataset.homeItem === 'card') {
      const middleOf = (card: HTMLElement) => card.offsetLeft + card.offsetWidth / 2;
      const ahead = column('card').filter((card) => (card.offsetTop - current.offsetTop) * step > 0);
      const nextTop = Math.min(...ahead.map((card) => card.offsetTop * step)) * step;
      const distance = (card: HTMLElement) => Math.abs(middleOf(card) - middleOf(current));
      target = ahead.filter((card) => card.offsetTop === nextTop).sort((left, right) => distance(left) - distance(right))[0];
    } else {
      const rows = column('list');
      const index = current ? rows.indexOf(current) + step : step === 1 ? 0 : rows.length - 1;
      target = rows[(index + rows.length) % rows.length];
    }
  } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const forward = (key === 'ArrowRight') !== (getComputedStyle(popup).direction === 'rtl');
    const cards = column('card');
    if (current?.dataset.homeItem !== 'card') {
      if (forward || !current) target = cards.find((card) => card.dataset.homeId === current?.dataset.homeId) ?? cards[0];
    } else {
      target = cards[cards.indexOf(current) + (forward ? 1 : -1)] ?? (forward ? undefined : column('list')[0]);
    }
  } else {
    return false;
  }
  target?.focus();
  return true;
};

const HomeContent: React.FC<{
  popupRef: React.RefObject<HTMLDivElement | null>;
  openedId: string | null;
  setOpenedId: (id: string | null) => void;
  close: (after?: () => void) => void;
  returnsFocus: () => boolean;
}> = ({ popupRef, openedId, setOpenedId, close, returnsFocus }) => {
  const { t } = useI18n();
  const { sections: { needsYou, running, waiting, recent }, cards, asks } = useHomeSections();
  const words = useLastWords(React.useMemo(() => [...cards.needsYou, ...cards.active, ...cards.recent], [cards]));
  const { projectOf } = useSessionPlace();
  const loaded = useGlobalSessionsStore((state) => state.hasLoaded);
  const opened = useGlobalSessionsStore((state) => (openedId ? state.entityById.get(openedId) : undefined));
  const [litId, setLitId] = React.useState<string | null>(null);
  const { usesFramelessChrome, side } = useDesktopWindowControlsLayout();

  const openFull = React.useCallback((session: Session) => guardGuestPageLeave(() => {
    useUIStore.getState().closeMainSurfaces();
    const directory = normalizePath(resolveGlobalSessionDirectory(session));
    useSessionUIStore.getState().setCurrentSession(session.id, directory ?? undefined);
    revealPanelQuestion(session.id, directory ?? null);
    close(focusChatInput);
  }), [close]);
  const openCard = (session: Session) => setOpenedId(session.id);

  // Coming back, the keyboard is on the card or row the chat was opened from.
  const lastOpenedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    const last = lastOpenedRef.current;
    lastOpenedRef.current = openedId;
    if (openedId !== null || last === null) return;
    const items = [...(popupRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? [])].filter((item) => item.dataset.homeId === last);
    (items.find((item) => item.dataset.homeItem === 'card') ?? items[0] ?? popupRef.current)?.focus({ preventScroll: true });
  }, [openedId, popupRef]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && (event.target.closest('[data-home-chat]') || !event.currentTarget.contains(event.target))) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !moveFocus(event.currentTarget, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const idAt = (target: EventTarget): string | null => (
    target instanceof Element ? target.closest<HTMLElement>(ITEM_SELECTOR)?.dataset.homeId ?? null : null
  );
  const keyboardHoldsItem = () => document.activeElement?.matches(ITEM_SELECTOR) === true;
  const onPointerOver = (event: React.PointerEvent) => {
    if (!keyboardHoldsItem()) setLitId(idAt(event.target));
  };
  const onPointerMove = (event: React.PointerEvent) => {
    if ((event.movementX === 0 && event.movementY === 0) || !keyboardHoldsItem()) return;
    popupRef.current?.focus({ preventScroll: true });
    setLitId(idAt(event.target));
  };

  const placeOf = (session: Session): string => (
    isChatDirectoryPath(session.directory) ? t('sessions.sidebar.activity.chatsTitle') : projectOf(session).label
  );
  const rows = (caption: I18nKey, entries: readonly HomeEntry[]) => (entries.length === 0 ? null : (
    <>
      <h2 className="px-2.5 pb-0.5 pt-4 typography-micro font-normal text-muted-foreground first:pt-0">{t(caption)}</h2>
      {entries.map((entry) => (
        <SessionRow
          key={entry.session.id}
          entry={entry}
          place={placeOf(entry.session)}
          opened={opened?.id === entry.session.id}
          lit={litId === entry.session.id}
          onOpen={openCard}
        />
      ))}
    </>
  ));
  const group = (caption: I18nKey, entries: readonly HomeEntry[], asksYou = false) => (entries.length === 0 ? null : (
    <section>
      <h2 className={cn('mb-2 flex gap-1.5 typography-ui-label font-medium', asksYou ? 'text-status-warning' : 'text-muted-foreground')}>
        {t(caption)}
        <span className="font-normal tabular-nums opacity-75">{entries.length}</span>
      </h2>
      <div className="home-cards">
        {entries.map((card) => (
          <HomeCard
            key={card.session.id}
            card={card}
            place={placeOf(card.session)}
            ask={asks.get(card.session.id)}
            words={words.get(card.session.id)}
            lit={litId === card.session.id}
            onOpen={openCard}
          />
        ))}
      </div>
    </section>
  ));
  const isEmpty = needsYou.length + running.length + waiting.length + recent.length === 0;

  return (
    <Dialog.Popup
      ref={popupRef}
      data-home-page
      initialFocus={popupRef}
      finalFocus={returnsFocus}
      onKeyDown={onKeyDown}
      onPointerOver={onPointerOver}
      onPointerMove={onPointerMove}
      onPointerLeave={() => { if (!keyboardHoldsItem()) setLitId(null); }}
      onFocus={(event) => setLitId(idAt(event.target))}
      onBlur={() => setLitId(null)}
      className={cn(
        'fixed inset-0 z-50 select-none overflow-hidden bg-background outline-none',
        'transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none',
        'data-[starting-style]:scale-[1.02] data-[starting-style]:opacity-0 data-[ending-style]:scale-[1.02] data-[ending-style]:opacity-0',
      )}
    >
      <Dialog.Title className="sr-only">{t('home.title')}</Dialog.Title>
      {usesFramelessChrome ? (
        <div className="absolute top-0 z-10 flex" style={{ [side]: 0 }}><WindowsWindowControls visible position={side} /></div>
      ) : null}
      <div className="flex h-full pt-12">
        <ScrollableOverlay outerClassName="h-full w-72 shrink-0" className="flex flex-col px-2 pb-4" disableHorizontal>
          {rows('overview.section.waiting', needsYou)}
          {rows('overview.section.running', running)}
          {rows('home.card.waiting', waiting)}
          {rows('home.section.recent', recent)}
          {isEmpty ? (
            <p className="px-2.5 typography-ui-label text-muted-foreground">{t(loaded ? 'home.empty' : 'sessions.sidebar.group.empty.loadingSessions')}</p>
          ) : null}
        </ScrollableOverlay>
        <div className="relative h-full min-w-0 flex-1">
          <div inert={opened !== undefined} className={cn('h-full', opened && 'invisible')}>
            <ScrollableOverlay outerClassName="h-full" className="px-4 pb-4" disableHorizontal>
              <div className="mx-auto flex max-w-[95rem] flex-col gap-6">
                {group('overview.section.waiting', cards.needsYou, true)}
                {group('home.section.active', cards.active)}
                {group('home.section.recent', cards.recent)}
              </div>
            </ScrollableOverlay>
          </div>
          {opened ? (
            <div
              data-home-backdrop
              className="absolute inset-0 px-12 pb-4"
              onClick={(event) => { if (event.target === event.currentTarget) setOpenedId(null); }}
            >
              <HomeChat key={opened.id} session={opened} place={placeOf(opened)} onOpenFull={openFull} />
            </div>
          ) : null}
        </div>
      </div>
      <button
        type="button"
        aria-label={t('dialog.common.actions.close')}
        onClick={() => close()}
        className={cn(
          'oc-control-focus app-region-no-drag absolute end-3 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-interactive-hover hover:text-foreground',
          usesFramelessChrome ? 'top-10' : 'top-2.5',
        )}
      >
        <Icon name="close" className="size-4" />
      </button>
    </Dialog.Popup>
  );
};

export function HomeView(): React.ReactNode {
  const open = useUIStore((state) => state.isHomeOpen);
  const popupRef = React.useRef<HTMLDivElement>(null);
  const { close, returnsFocus, runAfterClose } = useHomeDismissal(open, popupRef);
  const [openedId, setOpenedId] = React.useState<string | null>(null);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        if (details.reason === 'escape-key' && openedId !== null) {
          details.cancel();
          // An open list or menu in the message box takes Escape for itself.
          if (!details.event.defaultPrevented && !(details.event instanceof KeyboardEvent && isIMECompositionEvent(details.event))) setOpenedId(null);
          return;
        }
        close();
      }}
      onOpenChangeComplete={(next) => {
        if (next) return;
        setOpenedId(null);
        runAfterClose();
      }}
    >
      <Dialog.Portal>
        <HomeContent popupRef={popupRef} openedId={openedId} setOpenedId={setOpenedId} close={close} returnsFocus={returnsFocus} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
