import React from 'react';
import type { IconName } from '@/components/icon/icons';
import { useGuestPages } from '@/hooks/useGuestSurfaces';
import { useI18n } from '@/lib/i18n';
import { guestPackageIconSrc, resolveGuestIconName } from '@/lib/guests/icon';
import { getRuntimeUrlResolver } from '@/lib/runtime-url';
import type { ShortcutActionId } from '@/lib/shortcuts';
import { useEnterpriseMode } from '@/stores/useEnterprisePolicyStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSourceBoardChoice, useSourceBoardStore } from '@/stores/useSourceBoardStore';
import { useUIStore } from '@/stores/useUIStore';
import { orderSidebarPages } from './sidebarPageOrder';

type BuiltinPageId = 'home' | 'overview' | 'source-board' | 'scheduled' | 'archive' | 'stats' | 'integrations';

function builtinPageIcon(id: BuiltinPageId): IconName {
  switch (id) {
    case 'home': return 'home';
    case 'overview': return 'compass-3';
    case 'source-board': return 'git-pull-request';
    case 'scheduled': return 'calendar-schedule';
    case 'archive': return 'archive';
    case 'stats': return 'bar-chart';
    case 'integrations': return 'apps-2-add';
  }
}

export type SidebarPage = {
  id: string;
  label: string;
  icon: IconName;
  iconSrc: string | null;
  open: boolean;
  toggle: () => void;
  shortcut: ShortcutActionId | null;
};

const usePlacedSidebarPages = (enabled: boolean, atTop: boolean): readonly SidebarPage[] => {
  const pages = useArrangedSidebarPages(enabled);
  const hiddenPages = useSessionDisplayStore((state) => state.hiddenPages);
  const topPages = useSessionDisplayStore((state) => state.topPages);
  return React.useMemo(() => {
    const hidden = new Set(hiddenPages);
    const top = new Set(topPages);
    return pages.filter((page) => !hidden.has(page.id) && top.has(page.id) === atTop);
  }, [atTop, hiddenPages, pages, topPages]);
};

export const useSidebarPages = (enabled: boolean): readonly SidebarPage[] => usePlacedSidebarPages(enabled, false);

const PROJECT_PAGE_IDS: ReadonlySet<string> = new Set<BuiltinPageId>(['source-board', 'scheduled', 'archive', 'stats']);

const openPageOfProject = (pageId: string, projectId: string): void => {
  const ui = useUIStore.getState();
  switch (pageId) {
    case 'source-board':
      useSourceBoardStore.getState().update({ projectId, tab: 'repository' });
      ui.setSourceBoardOpen(true);
      break;
    case 'scheduled': ui.setScheduledTasksDialogOpen(true, projectId); break;
    case 'archive': ui.setArchivePageOpen(true, projectId); break;
    case 'stats': ui.setUsageStatsPageOpen(true, projectId); break;
  }
};

export const useSwitcherPageButtons = (): readonly SidebarPage[] => useProjectPages(usePagesWhenShown(true, false));

export const useTopSidebarPages = (enabled: boolean, ofSwitcherProject: boolean): readonly SidebarPage[] => {
  const pages = usePagesWhenShown(enabled, true);
  const scoped = useProjectPages(pages);
  return ofSwitcherProject ? scoped : pages;
};

const usePagesWhenShown = (enabled: boolean, atTop: boolean): readonly SidebarPage[] => {
  const hidden = useSessionDisplayStore((state) => state.hiddenSections.includes('pages'));
  return usePlacedSidebarPages(enabled && !hidden, atTop);
};

const useProjectPages = (pages: readonly SidebarPage[]): readonly SidebarPage[] => {
  const boardProjectId = useSourceBoardChoice().projectId;
  const pageProjectId = useUIStore((state) => state.pageProject.id);
  const place = useSessionDisplayStore((state) => state.switcherProjectId);
  const projectId = useProjectsStore((state) => state.projects.find((project) => project.id === place)?.id);
  return React.useMemo(() => pages.map((page) => {
    if (projectId === undefined || !PROJECT_PAGE_IDS.has(page.id)) return page;
    const open = page.open && projectId === (page.id === 'source-board' ? boardProjectId : pageProjectId);
    return { ...page, open, toggle: open ? page.toggle : () => openPageOfProject(page.id, projectId) };
  }), [boardProjectId, pageProjectId, pages, projectId]);
};

export const useArrangedSidebarPages = (enabled: boolean): readonly SidebarPage[] => {
  const pages = useAvailableSidebarPages(enabled);
  const pageOrder = useSessionDisplayStore((state) => state.pageOrder);
  return React.useMemo(() => (pageOrder.length === 0 ? pages : orderSidebarPages(pages, pageOrder)), [pageOrder, pages]);
};

const useAvailableSidebarPages = (enabled: boolean): readonly SidebarPage[] => {
  const { t } = useI18n();
  const isHomeOpen = useUIStore((state) => state.isHomeOpen);
  const overviewAvailable = useUIStore((state) => state.overviewFeatureAvailable);
  const isOverviewOpen = useUIStore((state) => state.isOverviewOpen);
  const isSourceBoardOpen = useUIStore((state) => state.isSourceBoardOpen);
  const isScheduledOpen = useUIStore((state) => state.isScheduledTasksDialogOpen);
  const isArchiveOpen = useUIStore((state) => state.isArchivePageOpen);
  const isUsageOpen = useUIStore((state) => state.isUsageStatsPageOpen);
  const isIntegrationsCatalogOpen = useUIStore((state) => state.isIntegrationsCatalogOpen);
  const openGuestPageId = useUIStore((state) => state.openGuestPageId);
  const enterpriseMode = useEnterpriseMode();
  const guestPages = useGuestPages();

  return React.useMemo((): readonly SidebarPage[] => {
    if (!enabled) return [];
    const ui = useUIStore.getState;
    const builtin = (id: BuiltinPageId, label: string, open: boolean, set: (open: boolean) => void, shortcut: ShortcutActionId | null = null): SidebarPage => (
      { id, label, icon: builtinPageIcon(id), iconSrc: null, open, toggle: () => set(!open), shortcut }
    );
    const pages = [builtin('home', t('home.title'), isHomeOpen, (open) => ui().setHomeOpen(open), 'toggle_home')];
    if (overviewAvailable) {
      pages.push(builtin('overview', t('overview.title'), isOverviewOpen, (open) => ui().setOverviewOpen(open), 'open_overview'));
    }
    pages.push(
      builtin('source-board', t('sourceBoard.title'), isSourceBoardOpen, (open) => ui().setSourceBoardOpen(open), 'toggle_source_board'),
      builtin('scheduled', t('sessions.sidebar.header.actions.scheduledTasks'), isScheduledOpen, (open) => ui().setScheduledTasksDialogOpen(open)),
      builtin('archive', t('sessions.sidebar.nav.archive'), isArchiveOpen, (open) => ui().setArchivePageOpen(open), 'open_archive'),
      builtin('stats', t('usageStats.openAction'), isUsageOpen, (open) => ui().setUsageStatsPageOpen(open)),
    );
    if (!enterpriseMode) {
      pages.push(builtin('integrations', t('integrationsCatalog.sidebar.open'), isIntegrationsCatalogOpen, (open) => ui().setIntegrationsCatalogOpen(open)));
    }
    for (const guest of guestPages) {
      const open = openGuestPageId === guest.id;
      pages.push({
        id: `guest:${guest.id}`,
        label: guest.pageTitle ?? guest.name,
        icon: resolveGuestIconName(guest.icon),
        iconSrc: guestPackageIconSrc(guest.id, guest.icon, getRuntimeUrlResolver().authenticatedAsset) ?? null,
        open,
        toggle: () => ui().setOpenGuestPage(open ? null : guest.id),
        shortcut: null,
      });
    }
    return pages;
  }, [enabled, enterpriseMode, guestPages, isArchiveOpen, isHomeOpen, isIntegrationsCatalogOpen, isOverviewOpen, isScheduledOpen, isSourceBoardOpen, isUsageOpen, openGuestPageId, overviewAvailable, t]);
};
