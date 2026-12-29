import React from 'react';

import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { FormCard } from '@/components/chat/FormCard';
import { formatCost } from '@/components/chat/work-status/subagentCost';
import { SubagentActivityText } from '@/components/chat/work-status/SubagentLive';
import { mayHoldUiBlock } from '@/components/chat/uiBlocks/taggedBlocks';
import { reportPreview } from '@/components/chat/work-status/subagentActivity';
import { formatTelemetryTokens } from '@/components/chat/work-status/telemetry';
import { useSubagentContextPercent } from '@/components/chat/work-status/useSubagentContextPercent';
import { useSubagentIdentity } from '@/components/chat/work-status/useSubagentIdentity';
import { subagentElapsedMs, useSubagentRows, type SubagentRow } from '@/components/chat/work-status/useSubagentRows';
import { Icon } from '@/components/icon/Icon';
import type { IconName } from '@/components/icon/icons';
import { formatSessionActivityDuration } from '@/components/session/sessionActivityDurationFormat';
import { Button } from '@/components/ui/button';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDurationTickerNow } from '@/hooks/useDurationTicker';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useSessionActivityStartedAt } from '@/sync/session-activity-timing';
import { useScopedBlockingForms, useScopedBlockingPermissions } from '@/sync/sync-context';
import type { BuddyState } from './buddyState';
import { BuddyReport } from './BuddyReport';
import { BuddyRequest } from './BuddyRequest';
import type { TeamBuddy } from './useBuddyTeam';

type Props = {
  buddy: TeamBuddy;
  state: BuddyState | 'stopped';
  title: string;
  directory: string | null;
  openSideChat: (sessionId: string, label: string, childDirectory?: string) => void;
  onLeave: () => void;
  onBack?: () => void;
};

const REPORTING_STATES: ReadonlySet<Props['state']> = new Set(['failed', 'done', 'stopped', 'idle']);

const useAgentTime = (row: SubagentRow): string => {
  const { t } = useI18n();
  const startedAt = useSessionActivityStartedAt(row.child.id);
  const live = startedAt !== undefined && !row.finished;
  const now = useDurationTickerNow(live);
  return formatSessionActivityDuration(live ? now - startedAt : subagentElapsedMs(row.child), t);
};

const AgentTime: React.FC<{ row: SubagentRow; directory: string | null }> = ({ row, directory }) => {
  const { t } = useI18n();
  const time = useAgentTime(row);
  const identity = useSubagentIdentity(row);
  const percent = useSubagentContextPercent(row.child, directory);
  const size = row.finished
    ? row.tokens > 0 ? t('chat.buddies.tokens', { count: formatTelemetryTokens(row.tokens) }) : null
    : percent !== null ? t('chat.buddies.context', { percent: Math.round(percent) }) : null;
  const details = [identity, size, row.cost > 0 ? formatCost(row.cost) : null].filter(Boolean).join(' · ');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} aria-label={[time, details].filter(Boolean).join(', ')} className="me-0.5 ms-1 shrink-0 cursor-default rounded text-[0.71875rem] leading-5 tabular-nums text-muted-foreground">{time}</span>
      </TooltipTrigger>
      {details ? <TooltipContent side="top" sideOffset={6}><span dir="auto">{details}</span></TooltipContent> : null}
    </Tooltip>
  );
};

const Glyph: React.FC<{ icon: IconName; label: string; onClick: () => void; autoFocus?: boolean }> = ({ icon, label, onClick, autoFocus }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button type="button" variant="ghost" size="icon" autoFocus={autoFocus} aria-label={label} onClick={onClick} className="-my-0.5 size-6 shrink-0 text-muted-foreground hover:text-foreground">
        <Icon name={icon} className="size-3.5" />
      </Button>
    </TooltipTrigger>
    <TooltipContent side="top" sideOffset={6}>{label}</TooltipContent>
  </Tooltip>
);

const HelperLine: React.FC<{ row: SubagentRow; onOpen: (title: string) => void }> = ({ row, onOpen }) => {
  const { t } = useI18n();
  const time = useAgentTime(row);
  const title = row.child.title?.trim() || t('chat.workStatus.subagent.untitled');
  return (
    <button type="button" onClick={() => onOpen(title)} className="flex w-full gap-2 rounded-md px-2 py-1 text-start typography-meta hover:bg-interactive-hover">
      <span dir="auto" className="min-w-0 flex-1 truncate text-foreground">{title}</span>
      <span className="shrink-0 tabular-nums text-muted-foreground">{time}</span>
    </button>
  );
};

const BubbleLine: React.FC<Pick<Props, 'buddy' | 'state' | 'directory'>> = ({ buddy, state, directory }) => {
  const { t } = useI18n();
  const report = buddy.row.run ? reportPreview(buddy.row.run.output) : '';
  if (state === 'queued') return t('chat.buddies.waitsFor', { names: buddy.waitsFor.join(', ') });
  if (state === 'blocked') return t('chat.buddies.waitsForMainAgent');
  if (state === 'failed') return report || t('chat.workStatus.subagent.failed');
  if (state === 'done') return report || t('chat.workStatus.subagent.done');
  if (state === 'stopped') return report || t('chat.workflow.agent.stopped');
  if (state === 'idle') return report || t('chat.buddies.state.idle');
  if (state === 'needs') return t('chat.buddies.state.needsYou');
  return <SubagentActivityText childId={buddy.id} directory={directory} identity="" quiet={t('chat.workStatus.subagent.activity.thinking')} />;
};

export const BuddyBubble: React.FC<Props> = ({ buddy, state, title, directory, openSideChat, onLeave, onBack }) => {
  const { t } = useI18n();
  const { openSession } = useChatColumnActions();
  const { id, row } = buddy;
  const [permission] = useScopedBlockingPermissions(id, directory ?? undefined);
  const [form] = useScopedBlockingForms(id, directory ?? undefined);
  const helpers = useSubagentRows(id, directory).filter((helper) => !helper.finished);
  const report = REPORTING_STATES.has(state) ? row.run?.output : undefined;
  const blockReport = report && mayHoldUiBlock(report) ? report : null;
  const goTo = (open: () => void) => () => {
    onLeave();
    open();
  };

  return (
    <>
      <div className="flex items-start gap-1">
        {onBack ? <Glyph icon="arrow-left-s" label={t('chat.buddies.backToFinished')} onClick={onBack} autoFocus /> : null}
        <h3 dir="auto" className="min-w-0 flex-1 typography-ui-label font-semibold leading-5 [overflow-wrap:anywhere]">{title}</h3>
        <AgentTime row={row} directory={directory} />
        <Glyph icon="layout-right" label={t('chat.buddies.openSideChat')} onClick={goTo(() => openSideChat(id, title, row.child.directory))} />
        <Glyph icon="external-link" label={t('chat.toast.shareAnswer.openSession')} onClick={goTo(() => openSession(id, directory))} />
      </div>
      {permission ? <BuddyRequest key={permission.id} permission={permission} directory={directory} /> : form ? (
        <ScrollableOverlay outerClassName="mt-3 max-h-80" disableHorizontal><FormCard key={form.id} form={form} keepDraft directory={directory ?? undefined} /></ScrollableOverlay>
      ) : blockReport ? <BuddyReport report={blockReport} directory={directory} /> : (
        <p dir="auto" className={cn('mt-2 line-clamp-4 typography-meta leading-relaxed [overflow-wrap:anywhere]', state === 'failed' ? 'text-[var(--status-error)]' : 'text-foreground')}>
          <BubbleLine buddy={buddy} state={state} directory={directory} />
        </p>
      )}
      {helpers.length > 0 ? (
        <ScrollableOverlay outerClassName="overlay-scrollbar-wrapper--no-gutter -mx-2 mt-2 max-h-40 w-auto" useScrollShadow scrollShadowSize={24} disableHorizontal>
          {helpers.map((helper) => (
            <HelperLine key={helper.child.id} row={helper} onOpen={(label) => goTo(() => openSideChat(helper.child.id, label, helper.child.directory))()} />
          ))}
        </ScrollableOverlay>
      ) : null}
    </>
  );
};
