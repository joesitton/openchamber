import React from 'react';

import { Icon } from '@/components/icon/Icon';
import type { IconName } from '@/components/icon/icons';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { TODO_STATUS_ICON } from '../todoStatus';
import { useListFold } from './listFold';
import { isActive, shownStepRange, useTaskSteps, type TaskStep } from './taskSteps';
import { WorkStatusTouchContext } from './touchContext';
import { WorkStatusCollapsibleSection, WorkStatusFoldRow, WorkStatusRow, WorkStatusValue } from './WorkStatusPrimitives';
import { useReportWorkStatusPresence } from './presenceContext';

type Props = {
  sessionId: string | null;
  directory: string | null;
};

const STEP_LOOK = {
  done: { icon: TODO_STATUS_ICON.completed, text: 'text-muted-foreground line-through' },
  current: { icon: TODO_STATUS_ICON.in_progress, text: 'font-medium text-foreground' },
  blocked: { icon: { name: 'error-warning', color: 'var(--status-warning)' }, text: 'font-medium text-foreground' },
  todo: { icon: TODO_STATUS_ICON.pending, text: 'text-[var(--oc-text-intermediate)]' },
} satisfies Record<TaskStep['state'], { icon: { name: IconName; color: string | undefined }; text: string }>;

const StepRow: React.FC<{ step: TaskStep; waitingLabel: string | null; next?: TaskStep }> = ({ step, waitingLabel, next }) => {
  const touch = React.useContext(WorkStatusTouchContext);
  const { icon, text } = STEP_LOOK[step.state];
  return (
    <div role="listitem" data-task-step={step.state} aria-current={isActive(step) ? 'step' : undefined} className="relative">
      <WorkStatusRow
        leading={(
          <span className="flex size-[0.8125rem] shrink-0 items-center justify-center">
            <Icon name={icon.name} className="size-3" style={icon.color ? { color: icon.color } : undefined} />
          </span>
        )}
        label={<span className={text}>{step.text}</span>}
        labelDir="auto"
        detail={step.state === 'blocked' ? <WorkStatusValue tone="warning">{waitingLabel}</WorkStatusValue> : undefined}
        tooltip={step.text}
      />
      {next ? (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute w-px bg-foreground/[0.14]',
            touch
              ? ['inset-s-5', step.state === 'blocked' ? 'top-7' : 'top-8', next.state === 'blocked' ? '-bottom-2' : '-bottom-3']
              : 'inset-s-3 top-[1.375rem] -bottom-1',
          )}
        >
          <span
            className={cn(
              'absolute inset-0 origin-top bg-[var(--status-success)] transition-[scale] duration-[250ms] ease-[var(--oc-ease-out)] motion-reduce:transition-none',
              step.state === 'done' ? 'scale-y-100' : 'scale-y-0',
            )}
          />
        </span>
      ) : null}
    </div>
  );
};

export const WorkStatusTasksSection: React.FC<Props> = ({ sessionId, directory }) => {
  const { t } = useI18n();
  const { steps, doneCount, active, waitingFor } = useTaskSteps(sessionId, directory);
  const [earlierOpen, toggleEarlier] = useListFold(sessionId);
  const [laterOpen, toggleLater] = useListFold(sessionId);

  useReportWorkStatusPresence('tasks', steps.length > 0);
  if (steps.length === 0) return null;

  const waitingLabel = waitingFor
    ? t(waitingFor === 'permission' ? 'multirun.overview.status.permission' : 'multirun.overview.status.question')
    : null;
  const { from, to } = shownStepRange(steps);
  const first = earlierOpen ? 0 : from;
  const last = laterOpen ? steps.length : to;

  return (
    <WorkStatusCollapsibleSection
      id="tasks"
      title={t('chat.workStatus.section.tasks')}
      icon="list-check-2"
      summary={`${doneCount}/${steps.length}`}
      defaultExpanded
      collapsedContent={active ? <div role="list"><StepRow step={active} waitingLabel={waitingLabel} /></div> : null}
    >
      {from > 0 ? (
        <WorkStatusFoldRow open={earlierOpen} onToggle={toggleEarlier} label={t('chat.workStatus.list.earlier', { count: from })} />
      ) : null}
      <div role="list">
        {steps.slice(first, last).map((step, index) => (
          <StepRow
            key={first + index}
            step={step}
            waitingLabel={waitingLabel}
            next={first + index < last - 1 ? steps[first + index + 1] : undefined}
          />
        ))}
      </div>
      {to < steps.length ? (
        <WorkStatusFoldRow open={laterOpen} onToggle={toggleLater} label={t('chat.workStatus.list.showMore', { count: steps.length - to })} />
      ) : null}
    </WorkStatusCollapsibleSection>
  );
};
