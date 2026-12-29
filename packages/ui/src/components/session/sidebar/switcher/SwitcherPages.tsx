import React from 'react';
import { Icon } from '@/components/icon/Icon';
import { GuestIcon } from '@/components/layout/GuestRailIcon';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useElementSize } from '@/hooks/useElementSize';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useSwitcherPageButtons } from '../pages/useSidebarPages';
import { iconSlots } from './projectSwitcherState';
import { SwitcherButton } from './SwitcherButton';
import { SWITCHER_BUTTON_CLASS } from './switcherButton.styles';

export const SwitcherFooterPages: React.FC = () => {
  const { t } = useI18n();
  const pages = useSwitcherPageButtons();
  const [barRef, barSize] = useElementSize<HTMLDivElement>();
  const slots = iconSlots(barSize);
  const shown = pages.length <= slots ? pages : pages.slice(0, Math.max(0, slots - 1));
  const rest = pages.slice(shown.length);
  return (
    <div ref={barRef} role="group" aria-label={t('sessions.sidebar.activity.pagesTitle')} className="flex h-7 min-w-0 flex-1 gap-0.5 overflow-hidden">
      {shown.map((page) => (
        <SwitcherButton key={page.id} label={page.label} pressed={page.open} side="top" onClick={page.toggle}>
          <GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-4" />
        </SwitcherButton>
      ))}
      {rest.length > 0 && slots > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={t('sessions.sidebar.activity.pagesTitle')} className={cn(SWITCHER_BUTTON_CLASS)}>
              <Icon name="more" className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top">
            {rest.map((page) => (
              <DropdownMenuItem key={page.id} onClick={page.toggle} className="flex items-center gap-2">
                <GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-4" />
                <span className="min-w-0 flex-1 truncate" dir="auto">{page.label}</span>
                {page.open ? <Icon name="check" className="size-4 shrink-0" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
};

export const SwitcherStripPages: React.FC = () => (
  <>
    {useSwitcherPageButtons().map((page) => (
      <SwitcherButton key={page.id} label={page.label} pressed={page.open} side="right" onClick={page.toggle}>
        <GuestIcon icon={page.icon} iconSrc={page.iconSrc ?? undefined} className="size-4" />
      </SwitcherButton>
    ))}
  </>
);
