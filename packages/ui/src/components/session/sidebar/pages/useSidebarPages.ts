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

export const useSidebarPages = (enabled: boolean): readonly SidebarPage[] => {
  const pages = useArrangedSidebarPages(enabled);
  const hiddenPages = useSessionDisplayStore((state) => state.hiddenPages);
  return React.useMemo(() => {
    if (hiddenPages.length === 0) return pages;
    const hidden = new Set(hiddenPages);
    return pages.filter((page) => !hidden.has(page.id));
  }, [hiddenPages, pages]);
};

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

export type SidebarProjectPage = Pick<SidebarPage, 'id' | 'label' | 'icon'> & {
  isOpenFor: (projectId: string) => boolean;
  toggleFor: (projectId: string) => void;
};

export const useSwitcherPages = (enabled: boolean): { global: readonly SidebarPage[]; project: readonly SidebarProjectPage[] } => {
  const hidden = useSessionDisplayStore((state) => state.hiddenSections.includes('pages'));
  const pages = useSidebarPages(enabled && !hidden);
  const boardProjectId = useSourceBoardChoice().projectId;
  const pageProjectId = useUIStore((state) => state.pageProject.id);
  return React.useMemo(() => ({
    global: pages.filter((page) => !PROJECT_PAGE_IDS.has(page.id)),
    project: pages.filter((page) => PROJECT_PAGE_IDS.has(page.id)).map((page): SidebarProjectPage => {
      const isOpenFor = (projectId: string) => page.open && projectId === (page.id === 'source-board' ? boardProjectId : pageProjectId);
      return {
        id: page.id, label: page.label, icon: page.icon, isOpenFor,
        toggleFor: (projectId) => { if (isOpenFor(projectId)) page.toggle(); else openPageOfProject(page.id, projectId); },
      };
    }),
  }), [boardProjectId, pageProjectId, pages]);
};

export const useSwitcherPageButtons = (): readonly SidebarPage[] => {
  const hidden = useSessionDisplayStore((state) => state.hiddenSections.includes('pages'));
  const pages = useSidebarPages(!hidden);
  const { project: projectPages } = useSwitcherPages(true);
  const place = useSessionDisplayStore((state) => state.switcherProjectId);
  const projectId = useProjectsStore((state) => state.projects.find((project) => project.id === place)?.id);
  return React.useMemo(() => pages.map((page) => {
    const projectPage = projectId === undefined ? undefined : projectPages.find((entry) => entry.id === page.id);
    if (!projectPage || projectId === undefined) return page;
    return { ...page, open: projectPage.isOpenFor(projectId), toggle: () => projectPage.toggleFor(projectId) };
  }), [pages, projectId, projectPages]);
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
