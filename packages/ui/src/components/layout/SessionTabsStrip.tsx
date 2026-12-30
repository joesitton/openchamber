import React from 'react';
import { createPortal } from 'react-dom';
import { keepRowInList, ROW_DRAG_AUTO_SCROLL } from '@/components/session/sidebar/rowDrag';
import { TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { scrollTabsWithWheel } from '@/components/ui/tab-strip-wheel';
import { formatShortcutForDisplay, getEffectiveShortcutCombo, getEffectiveShortcutPrefix, UNASSIGNED_SHORTCUT } from '@/lib/shortcuts';
import {
  DndContext,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  horizontalListSortingStrategy,
  rectSortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS as DndCSS } from '@dnd-kit/utilities';
import { ContextMenu } from '@base-ui/react/context-menu';
import { ContextMenu as ContextMenuRoot, ContextMenuContent } from '@/components/ui/context-menu';
import type { Session } from '@/lib/opencode/model';

import { contextSessionMenuSlots, type SessionMenuSlots } from '@/components/session/sidebar/sessions/sessionMenuSlots';
import { Icon } from '@/components/icon/Icon';
import { cn } from '@/lib/utils';
import { WindowMouseSensor } from '@/lib/windowMouseSensor';
import { isRightToLeft, useI18n } from '@/lib/i18n';
import { GLOBAL_SESSION_TAB_SCOPE, useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { isChatCoveredByPage, useUIStore } from '@/stores/useUIStore';
import { guardGuestPageLeave } from '@/lib/guests/page-dirty';
import { getRuntimeKey } from '@/lib/runtime-switch';
import { sessionTabChatsScope, sessionTabScopeFor, sessionTabSeedFor } from '@/lib/sessionTabScope';
import { activateSessionTabByIndex, closeSessionTabAndActivateNeighbour } from '@/lib/sessionTabs';
import { useShownSessionTabIds, useTabsFollowSidebar } from '@/lib/sessionTabView';
import { registerCloseTabTarget } from '@/lib/closeTabTarget';
import { isDesktopShell, isVSCodeRuntime } from '@/lib/desktop';
import { toggleSessionRead } from '@/components/session/sessionReadActions';
import { openSessionInSidePanel } from '@/components/session/sessionSidePanel';
import { useGlobalSessionsStore, resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { selectSession } from '@/sync/session-select';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useWithoutPendingRemovals } from '@/sync/session-optimistic-edits';
import { useSessionDraftsStore } from '@/stores/useSessionDraftsStore';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { useSessionUnread } from '@/sync/session-unread';
import { getLeadAvatar } from '@/lib/sessionLead';
import { LeadAvatarIcon } from '@/components/session/LeadAvatarIcon';
import { useHiddenWaitingTabs } from '@/hooks/useHiddenWaitingTabs';
import { useNewRequestShake } from '@/hooks/useNewRequestShake';
import { useSessionTabPeek, type SessionTabPeekControl } from '@/hooks/useSessionTabPeek';
import { useTabBarWithinChat } from '@/hooks/useTabBarWithinChat';
import { useMultiRunMemberIds } from '@/lib/multirun/useMultiRuns';
import { SessionProjectIcon } from './SessionProjectIcon';
import { SessionTabEdgeAlert } from './SessionTabEdgeAlert';
import { SessionTabList } from './SessionTabList';
import { SessionTabMark } from './SessionTabMark';
import { SessionTabHover, SessionTabPeek, type SessionTabHoverSide } from './SessionTabPeek';
import { pendingTabRequest } from './sessionTabRequests';
import { SESSION_TAB_EDGE_ALERT_PX, SESSION_TAB_EDGE_FADE_PX, sessionTabRevealDelta } from './sessionTabReveal';

const restrictToXAxis: Modifier = ({ transform }) => ({ ...transform, y: 0 });
const STRIP_MODIFIERS = [restrictToXAxis];
const SIDEBAR_MODIFIERS = [keepRowInList];

const SIDEBAR_SLOT_CLASS = 'h-7 w-full touch-manipulation';
const HEADER_SLOT_CLASS = 'mt-1.5 self-stretch contain-inline-size';
const HEADER_OPEN_SLOT_CLASS = 'min-w-44';
const HEADER_TAB_CLASS = 'rounded-t-lg pb-1.5';

const onActivationKey = (activate: () => void) => (event: React.KeyboardEvent): void => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  activate();
};

const returnToChat = (): void => {
  if (isChatCoveredByPage(useUIStore.getState())) guardGuestPageLeave(() => useUIStore.getState().closeMainSurfaces());
};

type SessionTab = { id: string; session: Session };

export type SessionTabMenuArgs = {
  session: Session;
  open: boolean;
  select: () => void;
  closeTab: () => void;
  closeOtherTabs: () => void;
  components: SessionMenuSlots;
};

const SessionTabItem: React.FC<{
  tab: SessionTab;
  peek: SessionTabPeekControl | null;
  tabNumber: number;
  isActive: boolean;
  isPreview: boolean;
  suppressControls: boolean;
  onSelect: (tab: SessionTab) => void;
  onPin: (id: string) => void;
  onClose: (id: string) => void;
  renderMenu: (args: SessionTabMenuArgs) => React.ReactNode;
  closeOtherTabs: (id: string) => void;
  onMenuOpenChangeComplete?: (open: boolean) => void;
  menuReturnsFocus?: () => boolean;
  isInSidebar: boolean;
  hoverSide: SessionTabHoverSide;
  children?: React.ReactNode;
}> = ({ isInSidebar, hoverSide, tab, peek, tabNumber, isActive, isPreview, suppressControls, onSelect, onPin, onClose, renderMenu, closeOtherTabs, onMenuOpenChangeComplete, menuReturnsFocus, children }) => {
  const { t } = useI18n();
  const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
  const tabPrefix = getEffectiveShortcutPrefix('switch_session_tab', shortcutOverrides);
  const tabShortcut = tabPrefix && tabPrefix !== UNASSIGNED_SHORTCUT && tabNumber <= 9
    ? formatShortcutForDisplay(`${tabPrefix}+${tabNumber}`)
    : undefined;
  const [contextMenuOpen, setContextMenuOpen] = React.useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: tab.id });

  const title = tab.session.title?.trim() || t('sessions.sidebar.session.untitled');

  const isUnread = useSessionUnread(tab.id);
  const isWaiting = useGlobalBlockingRequestsStore((state) => pendingTabRequest(state.bySession, tab.id) !== null);
  const leadAvatar = getLeadAvatar(tab.session);

  const openTab = () => {
    if (!isActive) onSelect(tab);
    else if (isInSidebar) returnToChat();
  };
  const isFocusable = !isActive || isInSidebar;

  const menuArgs: SessionTabMenuArgs = {
    session: tab.session,
    open: contextMenuOpen,
    select: openTab,
    closeTab: () => onClose(tab.id),
    closeOtherTabs: () => closeOtherTabs(tab.id),
    components: contextSessionMenuSlots,
  };

  return (
    <div
      ref={setNodeRef}
      style={{ transform: DndCSS.Translate.toString(transform), transition }}
      className={cn('app-region-no-drag session-tab-slot flex shrink-0', isInSidebar ? SIDEBAR_SLOT_CLASS : cn(HEADER_SLOT_CLASS, isActive ? HEADER_OPEN_SLOT_CLASS : 'min-w-24', 'touch-none'), isDragging && 'z-10 opacity-60')}
      data-active={isActive ? 'true' : 'false'}
      data-session-tab={tab.id}
      data-waiting={isWaiting ? 'true' : undefined}
      data-dragging={isDragging ? '' : undefined}
      {...(isActive ? { 'data-active-session-tab': true } : {})}
      {...attributes}
      {...listeners}
    >
      <ContextMenuRoot
        open={contextMenuOpen}
        onOpenChange={setContextMenuOpen}
        onOpenChangeComplete={(open) => onMenuOpenChangeComplete?.(open)}
      >
        <SessionTabHover peek={peek} sessionId={tab.id} title={title} shortcut={tabShortcut} side={hoverSide}>
        <ContextMenu.Trigger
              render={(triggerProps) => (
                <div
                  {...triggerProps}
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isFocusable ? 0 : undefined}
                  onClick={(event) => {
                    if (event.altKey) {
                      toggleSessionRead(tab.id, isUnread, t);
                      return;
                    }
                    const directory = resolveGlobalSessionDirectory(tab.session);
                    if (event.shiftKey && directory && !isVSCodeRuntime()) {
                      openSessionInSidePanel(tab.id, directory, title);
                      return;
                    }
                    openTab();
                  }}
                  onDoubleClick={isPreview ? () => onPin(tab.id) : undefined}
                  onKeyDown={isFocusable ? onActivationKey(openTab) : undefined}
                  onAuxClick={(event) => {
                    if (event.button === 1) {
                      event.preventDefault();
                      onClose(tab.id);
                    }
                  }}
                  className={cn(
                    'session-tab oc-control-focus group/session-tab relative flex w-full min-w-0 select-none items-center px-2',
                    isInSidebar ? 'rounded-md' : HEADER_TAB_CLASS,
                    isActive
                      ? 'session-tab-raised'
                      : 'cursor-pointer text-muted-foreground hover:bg-interactive-hover hover:text-foreground',
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-center">
                    <span className="relative me-1.5 inline-flex size-3.5 shrink-0 items-center justify-center">
                      <SessionProjectIcon
                        directory={resolveGlobalSessionDirectory(tab.session)}
                        projectID={tab.session.projectID || null}
                        className={cn(!suppressControls && 'group-hover/session-tab:opacity-0 group-has-[:focus-visible]/session-tab:opacity-0')}
                      />
                      {!suppressControls ? (
                        <Tooltip onOpenChange={(open, event) => { if (open && peek?.handle.isOpen) event.cancel(); }}>
                        <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={t('header.sessionTabs.closeTab')}
                          onClick={(event) => { event.stopPropagation(); onClose(tab.id); }}
                          onPointerDown={(event) => event.stopPropagation()}
                          className="oc-control-focus pointer-events-none absolute inset-0 flex items-center justify-center rounded text-muted-foreground opacity-0 hover:text-foreground focus-visible:pointer-events-auto focus-visible:opacity-100 group-hover/session-tab:pointer-events-auto group-hover/session-tab:opacity-100"
                        >
                          <Icon name="close" className="size-3.5" />
                        </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" sideOffset={6}><TooltipLabelWithShortcut label={t('header.sessionTabs.closeTab')} shortcut={isActive ? formatShortcutForDisplay(isDesktopShell() ? 'mod+w' : getEffectiveShortcutCombo('close_session_tab', shortcutOverrides), '') : undefined} /></TooltipContent>
                        </Tooltip>
                      ) : null}
                    </span>
                    {leadAvatar ? (
                      <LeadAvatarIcon sessionId={tab.id} avatar={leadAvatar} className="me-1 size-3 shrink-0" role="img" aria-hidden={false} aria-label={t('sessions.sidebar.session.leadMark')} />
                    ) : null}
                    <div
                      className={cn(
                        'min-w-0 flex-1 overflow-hidden whitespace-nowrap',
                        !suppressControls && 'session-tab-title',
                        isPreview && !suppressControls && 'italic',
                      )}
                    >
                      {isActive ? children : (
                        <div className="flex min-w-0 flex-col justify-center">
                          <span dir="auto" className="block max-w-full oc-ui-start-align text-[0.8125rem] font-medium leading-4">{title}</span>
                        </div>
                      )}
                    </div>
                    <SessionTabMark session={tab.session} isActive={isActive} className="ms-1.5" />
                  </div>
                </div>
              )}
        />
        </SessionTabHover>
        <ContextMenuContent finalFocus={() => menuReturnsFocus?.() ?? true} className="min-w-[190px]">
          {renderMenu(menuArgs)}
        </ContextMenuContent>
      </ContextMenuRoot>
    </div>
  );
};

export const SessionTabsStrip: React.FC<{
  renderMenu: (args: SessionTabMenuArgs) => React.ReactNode;
  onMenuOpenChangeComplete?: (open: boolean) => void;
  suppressActiveTabControls?: boolean;
  menuReturnsFocus?: () => boolean;
  sidebar?: { host: HTMLElement | null };
  children: React.ReactNode;
}> = ({ renderMenu, onMenuOpenChangeComplete, suppressActiveTabControls = false, menuReturnsFocus, sidebar, children }) => {
  const isInSidebar = sidebar !== undefined;
  const sidebarHost = sidebar?.host ?? null;
  const { t, direction } = useI18n();
  // external: https://docs.dndkit.com/presets/sortable/sortable-strategies RTL uses rectangle sorting because horizontal-list sorting assumes later items are farther right.
  const isRtl = direction === 'rtl';
  const tabIds = useSessionTabsStore((state) => state.tabIds);
  const previewTabId = useSessionTabsStore((state) => state.previewTabId);
  const ensureTab = useSessionTabsStore((state) => state.ensureTab);
  const pinTab = useSessionTabsStore((state) => state.pinTab);
  const closeOtherTabs = useSessionTabsStore((state) => state.closeOtherTabs);
  const reorderTabs = useSessionTabsStore((state) => state.reorderTabs);

  const currentSessionId = useSessionUIStore((state) => state.currentSessionId);
  const activeSessions = useWithoutPendingRemovals(useGlobalSessionsStore((state) => state.activeSessions));

  const followsSidebar = useTabsFollowSidebar();
  const shownTabIds = useShownSessionTabIds(tabIds);
  const perWorkspace = useUIStore((state) => state.sessionTabsPerWorkspace) && !followsSidebar;
  const enterScope = useSessionTabsStore((state) => state.enterScope);
  const sessionsLoaded = useGlobalSessionsStore((state) => state.hasLoaded);
  const currentSessionDirectory = useSessionUIStore((state) => state.currentSessionDirectory);
  const draftOpen = useSessionUIStore((state) => state.newSessionDraft.open);
  const workDraftId = useSessionUIStore((state) => state.newSessionDraft.workDraftId ?? null);
  const draftIsChat = useSessionUIStore((state) => state.newSessionDraft.target === 'chat');
  const draftDirectory = useSessionUIStore((state) => state.newSessionDraft.directoryOverride);
  const draftProjectId = useSessionUIStore((state) => state.newSessionDraft.selectedProjectId ?? null);
  const draftProjectPath = useProjectsStore((state) => {
    const projectId = draftProjectId ?? state.activeProjectId;
    return state.projects.find((project) => project.id === projectId)?.path ?? null;
  });

  const currentRunMemberIds = useMultiRunMemberIds(currentSessionId);
  React.useEffect(() => {
    if (!perWorkspace) {
      enterScope(GLOBAL_SESSION_TAB_SCOPE, () => []);
    } else {
      if (!sessionsLoaded) return;
      const runtimeKey = getRuntimeKey();
      const chatDraft = !currentSessionId && draftOpen && draftIsChat;
      const directory = currentSessionId ? currentSessionDirectory : draftOpen && !draftIsChat ? draftDirectory ?? draftProjectPath : null;
      const scope = chatDraft ? sessionTabChatsScope(runtimeKey) : sessionTabScopeFor(runtimeKey, directory);
      if (!scope) return;
      enterScope(scope, () => sessionTabSeedFor(
        directory,
        useGlobalSessionsStore.getState().activeSessions,
        useProjectsStore.getState().projects.map((project) => project.path),
      ));
    }
    if (currentSessionId) ensureTab(currentSessionId, currentRunMemberIds);
  }, [currentRunMemberIds, currentSessionDirectory, currentSessionId, draftDirectory, draftIsChat, draftOpen, draftProjectPath, ensureTab, enterScope, perWorkspace, sessionsLoaded]);

  const sessionsById = React.useMemo(() => {
    const map = new Map<string, Session>();
    for (const session of activeSessions) map.set(session.id, session);
    return map;
  }, [activeSessions]);

  const tabs = React.useMemo<SessionTab[]>(() => {
    const list: SessionTab[] = [];
    for (const id of shownTabIds) {
      const session = sessionsById.get(id);
      if (session) list.push({ id, session });
    }
    return list;
  }, [shownTabIds, sessionsById]);

  const handleSelect = React.useCallback((tab: SessionTab) => {
    guardGuestPageLeave(() => selectSession(tab.id, resolveGlobalSessionDirectory(tab.session)));
  }, []);

  const handleClose = React.useCallback((id: string) => {
    if (id === useSessionUIStore.getState().currentSessionId) guardGuestPageLeave(() => closeSessionTabAndActivateNeighbour(id));
    else closeSessionTabAndActivateNeighbour(id);
  }, []);

  const showDraftTab = !currentSessionId && draftOpen;
  const draftFirstLine = useSessionDraftsStore((state) => {
    if (!showDraftTab || !workDraftId) return '';
    const text = state.drafts.find((draft) => draft.id === workDraftId)?.text ?? '';
    return text.split(/\r?\n/).find((line) => line.trim())?.trim() ?? '';
  });

  const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
  const openNewSessionHere = React.useCallback(() => {
    const { currentSessionId: openId, newSessionDraft, openNewSessionDraft } = useSessionUIStore.getState();
    const directory = openId ? useDirectoryStore.getState().currentDirectory : newSessionDraft.directoryOverride;
    guardGuestPageLeave(() => openNewSessionDraft(directory ? { directoryOverride: directory } : undefined));
  }, []);

  const hasClosableTab = tabs.some((tab) => tab.id === currentSessionId) || (showDraftTab && tabs.length > 0);
  React.useEffect(() => {
    if (!hasClosableTab) return;
    return registerCloseTabTarget(() => {
      const id = useSessionUIStore.getState().currentSessionId;
      if (id) closeSessionTabAndActivateNeighbour(id);
      else activateSessionTabByIndex(-1);
    }, { current: document.body });
  }, [hasClosableTab]);

  const handleCloseOthers = React.useCallback((id: string) => {
    closeOtherTabs(id, followsSidebar ? tabs.map((tab) => tab.id) : undefined);
    if (currentSessionId && currentSessionId !== id) {
      const kept = tabs.find((tab) => tab.id === id);
      if (kept) handleSelect(kept);
    }
  }, [closeOtherTabs, currentSessionId, followsSidebar, handleSelect, tabs]);

  const sensors = useSensors(
    useSensor(WindowMouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  );

  const handleDragEnd = React.useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderTabs(String(active.id), String(over.id));
    }
  }, [reorderTabs]);

  const peek = useSessionTabPeek();
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const setSidebarScroller = React.useCallback((node: HTMLElement | null) => {
    scrollRef.current = node instanceof HTMLDivElement ? node : null;
  }, []);
  const [edges, setEdges] = React.useState({ left: false, right: false });
  const updateEdges = React.useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    const fromLeft = isRightToLeft(node) ? max + node.scrollLeft : node.scrollLeft;
    const left = fromLeft > 2;
    const right = fromLeft < max - 2;
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);
  const revealOpenTab = React.useCallback(() => {
    const node = scrollRef.current;
    const tab = node?.querySelector<HTMLElement>('[data-active-session-tab]');
    if (!node || !tab) return;
    if (sidebarHost) {
      tab.scrollIntoView({ block: 'nearest' });
      peek?.noteReveal(node);
      return;
    }
    const alertRoom = useGlobalBlockingRequestsStore.getState().bySession.size > 0 ? SESSION_TAB_EDGE_ALERT_PX : 0;
    const delta = sessionTabRevealDelta(node.getBoundingClientRect(), tab.getBoundingClientRect(), SESSION_TAB_EDGE_FADE_PX + alertRoom);
    if (delta === 0) return;
    node.scrollLeft += delta;
    peek?.noteReveal(node);
    updateEdges();
  }, [peek, sidebarHost, updateEdges]);
  React.useEffect(revealOpenTab, [currentSessionId, revealOpenTab]);

  const stripWidthRef = React.useRef(0);
  React.useEffect(() => {
    updateEdges();
    const node = scrollRef.current;
    if (!node || !globalThis.ResizeObserver) return;
    const observer = new ResizeObserver(() => {
      const previousWidth = stripWidthRef.current;
      stripWidthRef.current = node.clientWidth;
      const tab = node.querySelector('[data-active-session-tab]')?.getBoundingClientRect();
      if (tab && !isInSidebar && node.clientWidth < previousWidth) {
        const strip = node.getBoundingClientRect();
        const start = isRightToLeft(node) ? strip.right - tab.right : tab.left - strip.left;
        const wasInView = start < previousWidth && start + tab.width > 0;
        if (wasInView) revealOpenTab();
      }
      updateEdges();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [updateEdges, revealOpenTab, isInSidebar, shownTabIds, tabs.length, showDraftTab, currentSessionId]);

  const barRef = useTabBarWithinChat(!isInSidebar);

  const tabIdsInOrder = React.useMemo(() => tabs.map((tab) => tab.id), [tabs]);
  const tabSessions = React.useMemo(() => tabs.map((tab) => tab.session), [tabs]);

  const isOpenTabWaiting = useGlobalBlockingRequestsStore((state) => (
    currentSessionId !== null && tabIdsInOrder.includes(currentSessionId) && pendingTabRequest(state.bySession, currentSessionId) !== null
  ));

  useNewRequestShake(scrollRef, currentSessionId);
  const hiddenWaiting = useHiddenWaitingTabs({ stripRef: scrollRef, tabIds: tabIdsInOrder, currentSessionId });
  const [leftWaiting, rightWaiting] = isRtl ? [hiddenWaiting.end, hiddenWaiting.start] : [hiddenWaiting.start, hiddenWaiting.end];
  const clearLeft = leftWaiting.length > 0 ? SESSION_TAB_EDGE_ALERT_PX : 0;
  const clearRight = rightWaiting.length > 0 ? SESSION_TAB_EDGE_ALERT_PX : 0;
  const maskStops = [
    ...(edges.left ? [`transparent ${clearLeft}px`, `black ${clearLeft + SESSION_TAB_EDGE_FADE_PX}px`] : ['black']),
    ...(edges.right ? [`black calc(100% - ${clearRight + SESSION_TAB_EDGE_FADE_PX}px)`, `transparent calc(100% - ${clearRight}px)`] : ['black']),
  ];
  const maskImage = edges.left || edges.right ? `linear-gradient(to right, ${maskStops.join(', ')})` : undefined;

  const hiddenSessions = (ids: readonly string[]) => tabSessions.filter((session) => ids.includes(session.id));
  const selectListed = (session: Session) => handleSelect({ id: session.id, session });

  const showPendingTab = Boolean(currentSessionId) && !tabs.some((tab) => tab.id === currentSessionId);
  const fixedTabClassName = cn('app-region-no-drag session-tab-slot flex shrink-0 items-center session-tab-raised px-2', isInSidebar ? cn(SIDEBAR_SLOT_CLASS, 'rounded-md') : cn(HEADER_SLOT_CLASS, HEADER_OPEN_SLOT_CLASS, HEADER_TAB_CLASS));
  const fixedTabProps = isInSidebar ? { tabIndex: 0, onClick: returnToChat, onKeyDown: onActivationKey(returnToChat) } : undefined;
  const stripStrategy = isRtl ? rectSortingStrategy : horizontalListSortingStrategy;
  const sidebarHoverSide = isRtl ? 'left' : 'right';
  const hoverSide = isInSidebar ? sidebarHoverSide : 'bottom';

  const tabItems = (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={isInSidebar ? SIDEBAR_MODIFIERS : STRIP_MODIFIERS}
        autoScroll={isInSidebar ? ROW_DRAG_AUTO_SCROLL : true}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={tabIdsInOrder} strategy={isInSidebar ? verticalListSortingStrategy : stripStrategy}>
          {tabs.map((tab, index) => (
            <SessionTabItem
              tabNumber={index + 1}
              key={tab.id}
              tab={tab}
              peek={peek}
              isInSidebar={isInSidebar}
              hoverSide={hoverSide}
              isActive={tab.id === currentSessionId}
              isPreview={tab.id === previewTabId}
              suppressControls={tab.id === currentSessionId && suppressActiveTabControls}
              onSelect={handleSelect}
              onPin={pinTab}
              onClose={handleClose}
              renderMenu={renderMenu}
              closeOtherTabs={handleCloseOthers}
              onMenuOpenChangeComplete={onMenuOpenChangeComplete}
              menuReturnsFocus={menuReturnsFocus}
            >
              {tab.id === currentSessionId ? children : null}
            </SessionTabItem>
          ))}
        </SortableContext>
      </DndContext>
      {showDraftTab ? (
        <div role="tab" aria-selected {...fixedTabProps} className={fixedTabClassName} data-active="true" data-active-session-tab>
          <Icon name="edit" className="me-1.5 size-3.5 shrink-0" />
          <div className="session-tab-title min-w-0 flex-1 overflow-hidden whitespace-nowrap italic">
            <span dir="auto" className="block max-w-full oc-ui-start-align text-[0.8125rem] font-medium leading-4">
              {draftFirstLine || t('sessions.switcher.draftTitle')}
            </span>
          </div>
        </div>
      ) : null}
      {showPendingTab ? (
        <div role="tab" aria-selected {...fixedTabProps} className={fixedTabClassName} data-active="true">
          <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">{children}</div>
        </div>
      ) : null}
    </>
  );
  const peekCard = peek ? <SessionTabPeek peek={peek} sessions={tabSessions} currentSessionId={currentSessionId} side={hoverSide} /> : null;

  if (isInSidebar) {
    return sidebarHost ? createPortal(
      <>
        <ScrollableOverlay ref={setSidebarScroller} disableHorizontal outerClassName="min-h-0 flex-1" className="session-tabs-scroll px-2.5 pb-3">
          <div role="tablist" aria-orientation="vertical" aria-label={t('header.sessionTabs.stripAria')} className="flex flex-col gap-0.5 overflow-clip" {...peek?.stripProps}>
            {tabItems}
          </div>
          <button
            type="button"
            onClick={openNewSessionHere}
            className="oc-control-focus mt-0.5 flex h-7 w-full items-center rounded-md px-2 text-[0.8125rem] font-medium leading-4 text-muted-foreground hover:bg-interactive-hover hover:text-foreground"
          >
            <Icon name="add" className="me-1.5 size-3.5 shrink-0" />
            <span className="min-w-0 truncate">{t('sessions.sidebar.header.actions.newSession')}</span>
          </button>
        </ScrollableOverlay>
        {peekCard}
      </>,
      sidebarHost,
    ) : null;
  }

  return (
    <div ref={barRef} className="flex h-full min-w-0 flex-1 items-center" role="tablist" aria-label={t('header.sessionTabs.stripAria')}>
      <SessionTabList sessions={tabSessions} currentSessionId={currentSessionId} onSelect={selectListed} onClose={handleClose} />
      <div role="presentation" className="relative flex min-w-0 flex-initial self-stretch">
      {/* external: https://github.com/clauderic/dnd-kit/blob/master/packages/core/src/hooks/utilities/useRect.ts dnd-kit re-measures a dragged tab when a child is added to one of its ancestors, so each alert appears inside a holder of its own. */}
      <span className="contents"><SessionTabEdgeAlert side="start" sessions={hiddenSessions(hiddenWaiting.start)} onOpen={selectListed} /></span>
      <div
        ref={scrollRef}
        onScroll={() => {
          updateEdges();
          hiddenWaiting.update();
        }}
        onWheel={scrollTabsWithWheel}
        {...peek?.stripProps}
        className="session-tabs-scroll session-tabs-joined -mb-px flex min-w-0 flex-initial overflow-x-auto overscroll-x-contain"
        style={maskImage ? { maskImage, WebkitMaskImage: maskImage } : undefined}
        data-tabs-overflow={edges.left || edges.right ? '' : undefined}
      >
        <div role="presentation" className="grid flex-initial auto-cols-[minmax(auto,--spacing(44))] grid-flow-col gap-1.5 overflow-clip px-[var(--oc-tab-foot)]">
          {tabItems}
        </div>
      </div>
      {isOpenTabWaiting ? <span aria-hidden="true" className="session-tab-bleed" /> : null}
      <span className="contents"><SessionTabEdgeAlert side="end" sessions={hiddenSessions(hiddenWaiting.end)} onOpen={selectListed} /></span>
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={openNewSessionHere}
            aria-label={t('sessions.sidebar.header.actions.newSession')}
            className="app-region-no-drag oc-control-focus ms-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground oc-control-press oc-press-fade hover:text-foreground"
          >
            <Icon name="add" className="size-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          <TooltipLabelWithShortcut label={t('sessions.sidebar.header.actions.newSession')} shortcut={formatShortcutForDisplay(getEffectiveShortcutCombo('new_chat', shortcutOverrides), '')} />
        </TooltipContent>
      </Tooltip>
      {peekCard}
    </div>
  );
};
