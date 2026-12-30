import React from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Icon } from '@/components/icon/Icon';
import { cn } from '@/lib/utils';
import { isChatCoveredByPage, useUIStore } from '@/stores/useUIStore';
import { guardGuestPageLeave } from '@/lib/guests/page-dirty';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { getInlineStartSide, useI18n } from '@/lib/i18n';
import { WindowsWindowControls } from '@/components/desktop/WindowsWindowControls';
import { formatShortcutForDisplay, getEffectiveShortcutCombo } from '@/lib/shortcuts';
import { invokeDesktop } from '@/lib/desktop';
import { useDesktopWindowControlsLayout } from '@/hooks/useDesktopWindowControlsLayout';
import { useTrafficLightHeaderHeight } from '@/hooks/useTrafficLightHeaderHeight';
import { useProjectSwitcher } from '@/components/session/sidebar/switcher/projectSwitcherState';
import { useSessionTabsPlace, useSidebarTabsHostStore } from '@/lib/sessionTabsPlace';
import { isSidebarOnFiles, isTreeInSidebar } from '@/lib/workspace/fileTreePlace';
import { publishTitlebarControlsWidth } from './titlebarControlsWidth';
import { TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';

const ICON_BUTTON_CLASS =
  'app-region-no-drag inline-flex h-6 w-6 items-center justify-center gap-2 rounded-md typography-ui-label font-medium text-muted-foreground hover:bg-interactive-hover/60 hover:text-foreground oc-control-press oc-press-fade';

const FilesButton: React.FC = () => {
  const { t } = useI18n();
  const available = useUIStore(isTreeInSidebar);
  const switcher = useProjectSwitcher(true);
  const pressed = useUIStore((state) => state.isSidebarOpen && isSidebarOnFiles(state));
  const toggleSidebarFiles = useUIStore((state) => state.toggleSidebarFiles);
  const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
  if (!available || switcher === 'off') return null;
  const label = t('sessions.sidebar.view.files');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggleSidebarFiles}
          aria-label={label}
          aria-pressed={pressed}
          className={cn(ICON_BUTTON_CLASS, '-ms-1 shrink-0', pressed && 'oc-selected text-interactive-selection-foreground hover:text-interactive-selection-foreground')}
        >
          <Icon name="node-tree" className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <TooltipLabelWithShortcut label={label} shortcut={formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_sidebar_files', shortcutOverrides), '')} />
      </TooltipContent>
    </Tooltip>
  );
};

const HomeButton: React.FC = () => {
  const { t } = useI18n();
  const setHomeOpen = useUIStore((state) => state.setHomeOpen);
  const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
  const label = t('home.title');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => setHomeOpen(true)}
          aria-label={label}
          className={cn(ICON_BUTTON_CLASS, '-ms-1 shrink-0')}
        >
          <Icon name="home" className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <TooltipLabelWithShortcut label={label} shortcut={formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_home', shortcutOverrides), '')} />
      </TooltipContent>
    </Tooltip>
  );
};

const hasHeaderPublishedHeight = () => document.documentElement.style.getPropertyValue('--oc-header-height') !== '';

export const TitlebarLeftControls: React.FC = () => {
  const { t, locale, direction } = useI18n();
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const isSidebarOpen = useUIStore((state) => state.isSidebarOpen);
  const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const clusterRef = React.useRef<HTMLDivElement | null>(null);
  useTrafficLightHeaderHeight(rootRef, hasHeaderPublishedHeight);

  const toggleShortcut = formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_sidebar', shortcutOverrides));
  const handleNewSession = React.useCallback(() => {
    guardGuestPageLeave(() => {
      useUIStore.getState().closeMainSurfaces();
      useSessionUIStore.getState().openNewSessionDraft();
    });
  }, []);
  const isChatShown = useUIStore((state) => !isChatCoveredByPage(state));
  const sidebarShowsTabs = useSidebarTabsHostStore((state) => state.host !== null);
  const tabsPlace = useSessionTabsPlace();
  const tabsShown = tabsPlace === 'sidebar' ? sidebarShowsTabs : tabsPlace === 'top' && isChatShown;
  const { usesFramelessChrome, side: windowControlsSide } = useDesktopWindowControlsLayout();

  const handleOpenWindowsAppMenu = React.useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    void invokeDesktop('desktop_show_app_menu', {
      x: rect.left,
      y: rect.bottom,
      locale,
    }).catch((error) => {
      console.warn('[titlebar] failed to open app menu', error);
    });
  }, [locale]);

  React.useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    const node = clusterRef.current;
    if (!node) {
      return;
    }

    const publishWidth = () => {
      const width = Math.max(node.getBoundingClientRect().width, node.scrollWidth);
      publishTitlebarControlsWidth(width);
    };

    publishWidth();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(publishWidth);
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-titlebar-left-controls=""
      className="app-region-no-drag absolute inset-s-0 top-0 z-30 flex select-none items-center pe-2"
      style={{
        height: 'var(--oc-header-height, 3rem)',
        paddingInlineStart: 'var(--oc-titlebar-start-inset, 0.75rem)',
        maxWidth: isSidebarOpen ? 'var(--oc-left-sidebar-width, 100%)' : undefined,
      }}
    >
      <div ref={clusterRef} className="flex min-w-0 items-center gap-2">
        {usesFramelessChrome && windowControlsSide === getInlineStartSide(direction) ? (
          <WindowsWindowControls visible position={windowControlsSide} />
        ) : null}

        {usesFramelessChrome ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleOpenWindowsAppMenu}
                aria-label={t('header.actions.openAppMenuAria')}
                className={cn(ICON_BUTTON_CLASS, 'shrink-0')}
              >
                <Icon name="menu-2" className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t('header.actions.openAppMenu')}</p>
            </TooltipContent>
          </Tooltip>
        ) : null}

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={toggleSidebar}
              data-sidebar-toggle=""
              aria-label={t('header.actions.openSessionsAria')}
              aria-pressed={isSidebarOpen}
              className={cn(ICON_BUTTON_CLASS, 'shrink-0', isSidebarOpen && 'text-foreground')}
            >
              <Icon name="panel-left" className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('header.actions.openSessionsWithShortcut', { shortcut: toggleShortcut })}</p>
          </TooltipContent>
        </Tooltip>

        <HomeButton />

        <FilesButton />

        {tabsShown ? null : (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleNewSession}
                aria-label={t('sessions.sidebar.header.actions.newSession')}
                className={cn(ICON_BUTTON_CLASS, '-ms-1 shrink-0')}
              >
                <Icon name="edit-box" className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <TooltipLabelWithShortcut label={t('sessions.sidebar.header.actions.newSession')} shortcut={formatShortcutForDisplay(getEffectiveShortcutCombo('new_chat', shortcutOverrides), '')} />
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
};
