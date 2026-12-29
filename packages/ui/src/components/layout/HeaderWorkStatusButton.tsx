import React from 'react';
import { TooltipLabelWithShortcut } from '@/components/ui/action-toolbar';
import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { isWorkStatusSectionVisible } from '@/components/chat/work-status/sections';
import { useTaskSteps } from '@/components/chat/work-status/taskSteps';
import { useLoadSessionTodos } from '@/components/chat/work-status/useLoadSessionTodos';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { DESKTOP_HEADER_QUIET_ICON_BUTTON_CLASS } from './headerIconButtonClass';
import { useWorkStatusToggle } from './useWorkStatusToggle';

const TaskCount: React.FC<{ sessionId: string; directory: string }> = ({ sessionId, directory }) => {
  const { t } = useI18n();
  useLoadSessionTodos(sessionId, directory, true);
  const { steps, doneCount, active } = useTaskSteps(sessionId, directory);
  if (steps.length === 0) return null;
  const count = `${doneCount}/${steps.length}`;
  return (
    <span className={cn('typography-meta whitespace-nowrap tabular-nums', active?.state === 'blocked' ? 'text-status-warning' : 'text-muted-foreground')}>
      {active?.state === 'blocked' ? `${t('chat.sharePage.status.waitingForYou')} ${count}` : count}
    </span>
  );
};

export const HeaderWorkStatusButton: React.FC<{ available: boolean; showsTasks: boolean }> = ({ available, showsTasks }) => {
  const { t } = useI18n();
  const { active, label, shortcut, toggle } = useWorkStatusToggle(available);
  const sessionId = useSessionUIStore((state) => state.currentSessionId);
  const directory = useSessionUIStore((state) => state.currentSessionDirectory);
  const tasksEnabled = useUIStore((state) => isWorkStatusSectionVisible(state.workStatusHiddenSections, 'tasks'));
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-work-status-toggle="true"
          aria-pressed={active}
          onClick={toggle}
          className={cn(
            DESKTOP_HEADER_QUIET_ICON_BUTTON_CLASS,
            'w-auto min-w-6 gap-1.5 px-1',
            active && 'oc-selected text-interactive-selection-foreground hover:text-interactive-selection-foreground',
          )}
        >
          <Icon name="panel-card" className="h-4 w-4" />
          <span className="sr-only">{t('header.workStatusPanel.toggleAria')}</span>
          {showsTasks && !active && tasksEnabled && sessionId && directory
            ? <TaskCount sessionId={sessionId} directory={directory} />
            : null}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <TooltipLabelWithShortcut label={label} shortcut={shortcut} />
      </TooltipContent>
    </Tooltip>
  );
};
