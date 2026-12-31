import React from 'react';

import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { formatCost } from '@/components/chat/work-status/subagentCost';
import { useSubagentIdentity } from '@/components/chat/work-status/useSubagentIdentity';
import { subagentElapsedMs, useSubagentRows, type SubagentRow } from '@/components/chat/work-status/useSubagentRows';
import { AgentLogo } from '@/components/icon/AgentLogo';
import { Icon } from '@/components/icon/Icon';
import { formatSessionActivityDuration } from '@/components/session/sessionActivityDurationFormat';
import { SessionCardFoot, SessionCardHead, SessionCardPlanLine } from '@/components/session-card/SessionCard';
import { SessionCardBody } from '@/components/session-card/SessionCardBody';
import { SessionCardRequest } from '@/components/session-card/SessionCardRequest';
import { useSessionCard, useSessionCardPull } from '@/components/session-card/useSessionCard';
import { Button } from '@/components/ui/button';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDurationTickerNow } from '@/hooks/useDurationTicker';
import { usePeekedSessionMessages } from '@/hooks/usePeekedSessionMessages';
import { useStopSubagent } from '@/hooks/useStopSubagent';
import { useI18n } from '@/lib/i18n';
import { lastReplyMarkdown } from '@/lib/messages/lastReply';
import { sessionCardStateOf } from '@/lib/sessionCard/state';
import { readSessionWords } from '@/lib/sessionCard/words';
import { useSessionActivityStartedAt } from '@/sync/session-activity-timing';
import { useSessionTurnActivity } from '@/sync/global-session-status';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import { useScopedBlockingForms, useScopedBlockingPermissions } from '@/sync/sync-context';
import { PetCard, PetCardStop, PetCardTitle } from './PetCard';
import type { PetState } from './petState';
import { PetReport } from './PetReport';
import type { TeamPet } from './usePetTeam';

type Props = {
  pet: TeamPet;
  state: PetState | 'stopped';
  title: string;
  directory: string;
  openSideChat: (sessionId: string, label: string, childDirectory?: string) => void;
  onLeave: () => void;
  onBack?: () => void;
};

const OVER: ReadonlySet<Props['state']> = new Set(['failed', 'done', 'stopped', 'idle']);

const HelperLine: React.FC<{ row: SubagentRow; onOpen: (title: string) => void }> = ({ row, onOpen }) => {
  const { t } = useI18n();
  const startedAt = useSessionActivityStartedAt(row.child.id);
  const now = useDurationTickerNow(startedAt !== undefined);
  const title = row.child.title?.trim() || t('chat.workStatus.subagent.untitled');
  return (
    <button type="button" onClick={() => onOpen(title)} className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-start typography-meta hover:bg-interactive-hover">
      <AgentLogo agent={row.agent} className="size-3.5" />
      <span dir="auto" className="min-w-0 flex-1 truncate text-foreground">{title}</span>
      <span className="shrink-0 tabular-nums text-muted-foreground">
        {formatSessionActivityDuration(startedAt === undefined ? subagentElapsedMs(row.child) : now - startedAt, t)}
      </span>
    </button>
  );
};

const BackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const label = useI18n().t('chat.pets.backToFinished');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon" autoFocus aria-label={label} onClick={onClick} className="-ms-1.5 -me-1 size-6 shrink-0 text-muted-foreground hover:text-foreground">
          <Icon name="arrow-left-s" className="size-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>{label}</TooltipContent>
    </Tooltip>
  );
};

const useQuietLine = ({ waitsFor, row: { run } }: TeamPet, state: Props['state'], hasSteps: boolean): string | null => {
  const { t } = useI18n();
  if (state === 'queued') return t('chat.pets.waitsFor', { names: waitsFor.join(', ') });
  if (state === 'blocked') return t('chat.pets.waitsForMainAgent');
  if (state === 'stopped' || run?.state === 'cancelled') return t('chat.workflow.agent.stopped');
  if (state === 'idle') return t('chat.pets.state.idle');
  if (state === 'done') return t('chat.workStatus.subagent.done');
  if (state === 'needs' || state === 'failed' || hasSteps) return null;
  return t('chat.workStatus.subagent.activity.thinking');
};

export const PetBubble: React.FC<Props> = ({ pet, state, title, directory, openSideChat, onLeave, onBack }) => {
  const { t } = useI18n();
  const { openSession } = useChatColumnActions();
  const { id, row } = pet;
  const { child, run } = row;
  const isOver = OVER.has(state);
  const [permission] = useScopedBlockingPermissions(id, directory);
  const [form] = useScopedBlockingForms(id, directory);
  const helpers = useSubagentRows(id, directory).filter((helper) => !helper.finished);
  const identity = useSubagentIdentity(row);
  const activity = useSessionTurnActivity(id);
  const pull = useSessionCardPull(child);
  const { records, isLoaded, hasFailed } = usePeekedSessionMessages(id, directory);
  const words = React.useMemo(() => readSessionWords([...records].reverse()), [records]);

  const isWaiting = state === 'queued' || state === 'blocked';
  const card = sessionCardStateOf(state === 'failed' ? { ...child, outcome: 'failed' } : child, {
    blocking: state !== 'needs' ? null : permission || row.blocked ? 'permission' : 'question',
    activity: isOver ? null : isWaiting ? 'subagent' : activity ?? 'running',
    unread: false,
  });
  const { plan, steps, reply } = useSessionCard({ session: child, state: card, words, asked: null, showsWholeReply: true });
  const parentId = child.parentID ?? id;
  const { stopping, stop } = useStopSubagent({ sessionID: parentId, directory: sessionReadDirectory(parentId, directory), childSessionID: id, description: title });

  const wasStopped = state === 'stopped' || run?.state === 'cancelled';
  const written = React.useMemo(() => lastReplyMarkdown(records), [records]);
  const ownReply = isLoaded || hasFailed ? (state === 'failed' ? '' : written) || reply : '';
  const said = isOver ? (wasStopped ? '' : run?.output.trim()) || ownReply : '';
  const quietLine = useQuietLine(pet, state, steps.length > 0);
  const leaveTo = (open: () => void) => {
    onLeave();
    open();
  };

  return (
    <PetCard look={card.look}>
      <SessionCardHead
        session={child}
        subtitle={[identity, row.cost > 0 ? formatCost(row.cost) : null].filter(Boolean).join(' · ')}
        icon={<>{onBack ? <BackButton onClick={onBack} /> : null}<AgentLogo agent={row.agent} /></>}
        title={(
          <PetCardTitle onClick={({ shiftKey }) => leaveTo(() => (shiftKey ? openSideChat(id, title, child.directory) : openSession(id, directory)))}>
            {title}
          </PetCardTitle>
        )}
        readsTrimPoint={false}
      />
      <SessionCardPlanLine plan={plan} />
      <SessionCardBody plan={plan} steps={isWaiting ? [] : steps} reply={state === 'failed' ? said : undefined}>
        {said && state !== 'failed' ? <PetReport report={said} directory={directory} /> : null}
        {quietLine && !said ? <span dir="auto" className="text-muted-foreground">{quietLine}</span> : null}
        {helpers.length > 0 ? (
          <ScrollableOverlay outerClassName="overlay-scrollbar-wrapper--no-gutter -mx-2 max-h-40 w-auto" useScrollShadow scrollShadowSize={24} disableHorizontal>
            {helpers.map((helper) => (
              <HelperLine key={helper.child.id} row={helper} onOpen={(label) => leaveTo(() => openSideChat(helper.child.id, label, helper.child.directory))} />
            ))}
          </ScrollableOverlay>
        ) : null}
      </SessionCardBody>
      <SessionCardRequest directory={directory} permission={permission} form={form} />
      <SessionCardFoot session={child} state={card} pull={pull} totals={words.totals} showsSteps>
        {isOver || isWaiting ? null : <PetCardStop label={t('chat.toolPart.subagent.stop')} stopping={stopping} onStop={stop} />}
      </SessionCardFoot>
    </PetCard>
  );
};
