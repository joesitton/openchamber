import React from 'react';
import { useHomeAskCount } from '@/components/home/useHomeAskCount';
import { GuestIcon } from '@/components/layout/GuestRailIcon';
import { TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import { formatShortcutForDisplay, getEffectiveShortcutCombo } from '@/lib/shortcuts';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { useTopSidebarPages, type SidebarPage } from '../pages/useSidebarPages';
import { SidebarInsetLine } from './SidebarInsetLine';

const HomeAsks: React.FC = () => {
  const { t } = useI18n();
  const asking = useHomeAskCount();
  if (asking === 0) return null;
  return (
    <span className="shrink-0 typography-micro tabular-nums text-status-warning">
      {t(asking === 1 ? 'home.headline.asksOne' : 'home.headline.asksMany', { count: asking })}
    </span>
  );
};

const TopPageRow: React.FC<{ page: SidebarPage }> = ({ page }) => {
  const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
  const shortcut = page.shortcut ? formatShortcutForDisplay(getEffectiveShortcutCombo(page.shortcut, shortcutOverrides), '') : '';
  const row = (
    <button
      type="button"
      data-sidebar-top-page={page.id}
      onClick={page.toggle}
      aria-pressed={page.open}
      className={cn(
        'flex h-8 w-full items-center gap-2 rounded-md px-2 text-start oc-control-focus outline-none',
        page.open ? 'oc-selected text-interactive-selection-foreground' : 'hover:bg-interactive-hover/60',
      )}
    >
      <span className="inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground">
        <GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-4" />
      </span>
      <span className={cn('min-w-0 flex-1 truncate typography-ui-label font-medium', page.open ? 'text-interactive-selection-foreground' : 'text-foreground')} dir="auto">{page.label}</span>
      {page.id === 'home' ? <HomeAsks /> : null}
    </button>
  );
  if (!shortcut) return row;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{row}</TooltipTrigger>
      <TooltipContent side="right">
        <TooltipLabelWithShortcut label={page.label} shortcut={shortcut} />
      </TooltipContent>
    </Tooltip>
  );
};

export const SidebarTopPages: React.FC<{ enabled: boolean; ofSwitcherProject: boolean }> = ({ enabled, ofSwitcherProject }) => {
  const pages = useTopSidebarPages(enabled, ofSwitcherProject);
  if (pages.length === 0) return null;
  return (
    <div className="select-none shrink-0 px-2.5 pt-1">
      <div className="flex flex-col gap-1">
        {pages.map((page) => <TopPageRow key={page.id} page={page} />)}
      </div>
      <SidebarInsetLine className="mt-2.5 mb-1.5" />
    </div>
  );
};
