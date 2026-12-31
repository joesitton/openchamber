import React from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { focusChatInput } from '@/components/chat/composer/editor/dom';
import { WindowsWindowControls } from '@/components/desktop/WindowsWindowControls';
import { useAskedText } from '@/components/overview/useOverviewData';
import { useSessionPlaceLabel } from '@/components/session-card/useSessionPlaceLabel';
import { ChatView } from '@/components/views/ChatView';
import { useDesktopWindowControlsLayout } from '@/hooks/useDesktopWindowControlsLayout';
import { useMinuteTickerNow } from '@/hooks/useDurationTicker';
import { useHomeChatReturnFocus } from '@/hooks/useHomeChatReturnFocus';
import { useHomeDismissal } from '@/hooks/useHomeDismissal';
import { useLastWords } from '@/hooks/useLastWords';
import { guardGuestPageLeave } from '@/lib/guests/page-dirty';
import { buildHomeActivity, countEditedFiles } from '@/lib/home/homeActivity';
import type { HomeEntry } from '@/lib/home/homeSections';
import { useI18n } from '@/lib/i18n';
import { isIMECompositionEvent } from '@/lib/ime';
import type { Session } from '@/lib/opencode/model';
import { normalizePath } from '@/lib/pathNormalization';
import { sessionCardStateOf } from '@/lib/sessionCard/state';
import { cn } from '@/lib/utils';
import { revealPanelQuestion } from '@/lib/workflows/panel';
import { resolveGlobalSessionDirectory, useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useHomeViewStore, type HomeLevel } from '@/stores/useHomeViewStore';
import { LivePartsVisible } from '@/sync/session-message-hooks';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { HomeChat, type PinnedChat } from './HomeChat';
import { HomeComposer } from './HomeComposer';
import { HomeHeader } from './HomeHeader';
import { HomeCardRow, HomeOverview } from './HomeLevels';
import { morphHome } from './homeMorph';
import { HomePanel } from './HomePanel';
import { flyHomeSpark } from './homeSpark';
import { HomeTranscript, type CardTranscript } from './HomeTranscript';
import { useHomeSections } from './useHomeSections';
import '@/styles/home.css';

const ITEM_SELECTOR = '[data-home-item]';
const OWN_KEYS_SELECTOR = '[data-home-chat], [data-home-box], .home-wide, [aria-haspopup]';
const ACTIVITY_SESSIONS = 12;
const KEEPS_TAB_SELECTOR = 'input, textarea, [contenteditable="true"], :focus-visible';

const moveFocus = (popup: HTMLElement, key: string): boolean => {
  const items = [...popup.querySelectorAll<HTMLElement>(ITEM_SELECTOR)].filter((item) => !item.closest('[inert]'));
  const column = (name: string) => items.filter((item) => item.dataset.homeItem === name);
  const boxOf = (item: HTMLElement) => item.closest<HTMLElement>('.home-card') ?? item;
  const active = document.activeElement;
  const current = items.find((item) => item === active) ?? items.find((item) => active !== null && boxOf(item).contains(active));
  let target: HTMLElement | undefined;
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const step = key === 'ArrowDown' ? 1 : -1;
    if (current?.dataset.homeItem === 'card') {
      const topOf = (card: HTMLElement) => boxOf(card).offsetTop;
      const middleOf = (card: HTMLElement) => boxOf(card).offsetLeft + boxOf(card).offsetWidth / 2;
      const ahead = column('card').filter((card) => (topOf(card) - topOf(current)) * step > 0);
      const nextTop = Math.min(...ahead.map((card) => topOf(card) * step)) * step;
      const distance = (card: HTMLElement) => Math.abs(middleOf(card) - middleOf(current));
      target = ahead.filter((card) => topOf(card) === nextTop).sort((left, right) => distance(left) - distance(right))[0];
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
  if (target) boxOf(target).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
};

const HomeContent: React.FC<{
  popupRef: React.RefObject<HTMLDivElement | null>;
  openedId: string | null;
  setOpenedId: (id: string | null) => void;
  close: (after?: () => void) => void;
  returnsFocus: () => boolean;
  Chat: PinnedChat;
  Transcript: CardTranscript;
  Composer: typeof HomeComposer;
}> = ({ popupRef, openedId, setOpenedId, close, returnsFocus, Chat, Transcript, Composer }) => {
  const { t } = useI18n();
  const { sections: { needsYou, running, waiting, recent }, cards, asks } = useHomeSections();
  const placeOf = useSessionPlaceLabel();
  const loaded = useGlobalSessionsStore((state) => state.hasLoaded);
  const opened = useGlobalSessionsStore((state) => (openedId ? state.entityById.get(openedId) : undefined));
  const openedCard = React.useMemo((): HomeEntry | null => (opened
    ? [...needsYou, ...running, ...waiting, ...recent].find(({ session }) => session.id === opened.id)
      ?? { session: opened, state: sessionCardStateOf(opened, { blocking: null, activity: null, unread: false }), pull: null }
    : null), [needsYou, opened, recent, running, waiting]);
  const level = useHomeViewStore((state) => state.level);
  const followed = React.useMemo(() => {
    const shown = [...cards.needsYou, ...cards.active, ...cards.recent];
    const ids = new Set(shown.map(({ session }) => session.id));
    return [...shown, ...recent.slice(0, ACTIVITY_SESSIONS).filter(({ session }) => !ids.has(session.id))];
  }, [cards, recent]);
  const { words, histories, failed } = useLastWords(React.useMemo(() => (
    openedCard && !followed.some(({ session }) => session.id === openedCard.session.id) ? [openedCard, ...followed] : followed
  ), [followed, openedCard]));
  const askedText = useAskedText();
  const askedIn = (sessionId: string): string | null => {
    const ask = asks.get(sessionId);
    return ask ? askedText(ask) : null;
  };
  const activity = buildHomeActivity(followed, histories, ({ session }) => askedIn(session.id) || words.get(session.id)?.said || '');
  const now = useMinuteTickerNow(true);
  const edited = React.useMemo(() => countEditedFiles(histories.values(), now), [histories, now]);
  const [litId, setLitId] = React.useState<string | null>(null);
  const { usesFramelessChrome, side } = useDesktopWindowControlsLayout();

  const openFull = React.useCallback((session: Session) => guardGuestPageLeave(() => {
    useUIStore.getState().closeMainSurfaces();
    const directory = normalizePath(resolveGlobalSessionDirectory(session));
    useSessionUIStore.getState().setCurrentSession(session.id, directory ?? undefined);
    revealPanelQuestion(session.id, directory ?? null);
    close(focusChatInput);
  }), [close]);
  const openCard = React.useCallback(({ id }: Pick<Session, 'id'>) => setOpenedId(id), [setOpenedId]);
  const flySent = React.useCallback((id: string, from: DOMRect) => {
    useHomeViewStore.getState().markSent(id, Date.now());
    flyHomeSpark(from, () => (
      popupRef.current?.querySelector<HTMLElement>(`.home-level :is(.home-card, .home-wide)[data-home-id="${CSS.escape(id)}"]`) ?? null
    ));
  }, [popupRef]);
  const pressedBesideRef = React.useRef(false);
  useHomeChatReturnFocus(openedId, popupRef, ITEM_SELECTOR);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || !(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return;
    if (event.key === 'Tab') {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || openedId !== null || isEmpty) return;
      if (event.target !== event.currentTarget && !event.target.matches('[data-home-item="card"]') && event.target.matches(KEEPS_TAB_SELECTOR)) return;
      if (event.target.closest('.home-card')?.querySelector('.session-card-plan-toggle')) return;
      event.preventDefault();
      popupRef.current?.focus({ preventScroll: true });
      changeLevel(level === 'cards' ? 'overview' : 'cards');
      return;
    }
    if (event.target.closest(OWN_KEYS_SELECTOR) && !event.target.matches(ITEM_SELECTOR)) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !moveFocus(event.currentTarget, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const idAt = (target: EventTarget): string | null => (
    target instanceof Element && !target.closest('.home-panel') ? target.closest<HTMLElement>('[data-home-id]')?.dataset.homeId ?? null : null
  );
  const keyboardHoldsItem = () => document.activeElement?.matches(ITEM_SELECTOR) === true;
  const onPointerOver = (event: React.PointerEvent) => {
    if (event.pointerType !== 'touch' && !keyboardHoldsItem()) setLitId(idAt(event.target));
  };
  const onPointerMove = (event: React.PointerEvent) => {
    if ((event.movementX === 0 && event.movementY === 0) || !keyboardHoldsItem()) return;
    popupRef.current?.focus({ preventScroll: true });
    setLitId(idAt(event.target));
  };

  const levelProps = { cards, askedIn, words, failed, litId, placeOf, onOpen: openCard };
  const changeLevel = (next: HomeLevel) => morphHome(popupRef.current, () => useHomeViewStore.getState().setLevel(next));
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
      onFocus={(event) => { if (event.target.matches(':focus-visible')) setLitId(idAt(event.target)); }}
      onBlur={() => setLitId(null)}
      className={cn(
        'fixed inset-0 z-50 flex flex-col select-none overflow-hidden bg-background outline-none',
        'transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none',
        'data-[starting-style]:scale-[1.02] data-[starting-style]:opacity-0 data-[ending-style]:scale-[1.02] data-[ending-style]:opacity-0',
      )}
    >
      <Dialog.Title className="sr-only">{t('home.title')}</Dialog.Title>
      {usesFramelessChrome ? (
        <div dir="ltr" className={cn('flex shrink-0', side === 'right' && 'justify-end')}><WindowsWindowControls visible position={side} /></div>
      ) : null}
      <HomeHeader cards={cards} edited={edited} onChangeLevel={isEmpty ? null : changeLevel} onClose={() => close()} />
      <div className="home-body">
        <HomePanel activity={activity} recent={cards.recent} words={words} openedId={opened?.id ?? null} placeOf={placeOf} onOpen={openCard} />
        <div className="home-stage">
          <div inert={opened !== undefined} className={cn('home-level', opened && 'invisible')}>
            <div className="home-views min-h-0 flex-1">
              <LivePartsVisible.Provider value={opened === undefined}>
                {isEmpty ? (
                  <p className="home-column typography-ui-label text-muted-foreground">{t(loaded ? 'home.empty' : 'sessions.sidebar.group.empty.loadingSessions')}</p>
                ) : level === 'cards'
                  ? <HomeCardRow {...levelProps} onOpenFull={openFull} Transcript={Transcript} />
                  : <HomeOverview {...levelProps} />}
              </LivePartsVisible.Provider>
            </div>
            <Composer active={opened === undefined} onOpen={openCard} onSent={flySent} />
          </div>
          {openedCard ? (
            <div
              data-home-backdrop
              className="absolute inset-0 px-4"
              onPointerDown={(event) => { pressedBesideRef.current = event.target === event.currentTarget; }}
              onClick={(event) => { if (pressedBesideRef.current && event.target === event.currentTarget) setOpenedId(null); }}
            >
              <HomeChat
                key={openedCard.session.id}
                card={openedCard}
                place={placeOf(openedCard.session)}
                asked={askedIn(openedCard.session.id)}
                words={words.get(openedCard.session.id)}
                onOpenFull={openFull}
                Chat={Chat}
              />
            </div>
          ) : null}
        </div>
      </div>
    </Dialog.Popup>
  );
};

export function HomeView({ Chat = ChatView, Transcript = HomeTranscript, Composer = HomeComposer }: { Chat?: PinnedChat; Transcript?: CardTranscript; Composer?: typeof HomeComposer }): React.ReactNode {
  const open = useUIStore((state) => state.isHomeOpen);
  const popupRef = React.useRef<HTMLDivElement>(null);
  const { close, returnsFocus, runAfterClose } = useHomeDismissal(open, popupRef);
  const [openedId, setOpenedId] = React.useState<string | null>(null);
  const show = React.useCallback((id: string | null) => morphHome(popupRef.current, () => setOpenedId(id), id ?? openedId ?? undefined), [openedId]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        if (details.reason === 'escape-key') {
          const isTaken = details.event.defaultPrevented || (details.event instanceof KeyboardEvent && isIMECompositionEvent(details.event));
          details.cancel();
          if (isTaken) return;
          if (openedId !== null) show(null);
          else if (useHomeViewStore.getState().level === 'cards') morphHome(popupRef.current, () => useHomeViewStore.getState().setLevel('overview'));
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
        <HomeContent popupRef={popupRef} openedId={openedId} setOpenedId={show} close={close} returnsFocus={returnsFocus} Chat={Chat} Transcript={Transcript} Composer={Composer} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
