import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n, type I18nKey } from '@/lib/i18n';
import { formatShortcutForDisplay, getEffectiveShortcutCombo } from '@/lib/shortcuts';
import { cn } from '@/lib/utils';
import type { SidebarView } from '@/lib/workspace/fileTreePlace';
import { useUIStore } from '@/stores/useUIStore';
import { useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';
import { useHasUnreadSession } from '@/sync/session-unread';

const VIEWS = [
  { view: 'sessions', icon: 'chat-4', labelKey: 'sessions.sidebar.view.sessions' },
  { view: 'files', icon: 'node-tree', labelKey: 'sessions.sidebar.view.files' },
] as const satisfies readonly { view: SidebarView; icon: string; labelKey: I18nKey }[];

const MARK_CLASS = 'absolute -end-1 -top-1 size-3.5 rounded-full bg-background';

const SessionsMark: React.FC = () => {
  const { t } = useI18n();
  const waiting = useGlobalBlockingRequestsStore((state) => state.bySession.size > 0);
  const permission = useGlobalBlockingRequestsStore((state) => [...state.bySession.values()].some(({ permissions }) => permissions.length > 0));
  const unread = useHasUnreadSession();
  const waitingIcon = permission ? 'status-permission' : 'status-question';
  if (!waiting && !unread) return null;
  return (
    <>
      <Icon
        name={waiting ? waitingIcon : 'status-unread'}
        className={cn(MARK_CLASS, waiting ? 'text-[var(--status-warning)]' : 'text-[var(--status-success)]')}
      />
      <span className="sr-only">{t(waiting ? 'sessions.sidebar.view.waiting' : 'sessions.sidebar.view.unread')}</span>
    </>
  );
};

export const SidebarViewSwitch: React.FC = () => {
  const { t } = useI18n();
  const current = useUIStore((state) => state.sidebarView);
  const setSidebarView = useUIStore((state) => state.setSidebarView);
  const shortcutOverrides = useUIStore((state) => state.shortcutOverrides);
  const shortcut = formatShortcutForDisplay(getEffectiveShortcutCombo('toggle_sidebar_files', shortcutOverrides), '');
  return (
    <div
      role="group"
      aria-label={t('sessions.sidebar.view.label')}
      className="oc-recessed me-2.5 inline-flex shrink-0 items-center rounded-[var(--oc-radius-tile)] bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] p-0.5"
    >
      {VIEWS.map(({ view, icon, labelKey }) => (
        <Tooltip key={view}>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={current === view}
              onClick={() => setSidebarView(view)}
              className={cn(
                'relative inline-flex h-6 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground oc-control-focus outline-none',
                current === view && 'oc-raised bg-background text-foreground dark:bg-surface-elevated',
              )}
            >
              <Icon name={icon} className="size-4" />
              <span className="sr-only">{t(labelKey)}</span>
              {view === 'sessions' && current === 'files' ? <SessionsMark /> : null}
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={4}>
            <TooltipLabelWithShortcut label={t(labelKey)} shortcut={current === view ? '' : shortcut} />
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
};
