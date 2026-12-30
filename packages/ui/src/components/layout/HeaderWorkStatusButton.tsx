import React from 'react';
import { TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { DESKTOP_HEADER_QUIET_ICON_BUTTON_CLASS } from './headerIconButtonClass';
import { useWorkStatusToggle } from './useWorkStatusToggle';

export const HeaderWorkStatusButton: React.FC<{ available: boolean }> = ({ available }) => {
  const { t } = useI18n();
  const { active, label, shortcut, toggle } = useWorkStatusToggle(available);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-work-status-toggle="true"
          aria-pressed={active}
          aria-label={t('header.workStatusPanel.toggleAria')}
          onClick={toggle}
          className={cn(
            DESKTOP_HEADER_QUIET_ICON_BUTTON_CLASS,
            active && 'oc-selected text-interactive-selection-foreground hover:text-interactive-selection-foreground',
          )}
        >
          <Icon name="panel-card" className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <TooltipLabelWithShortcut label={label} shortcut={shortcut} />
      </TooltipContent>
    </Tooltip>
  );
};
