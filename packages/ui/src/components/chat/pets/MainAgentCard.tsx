import React from 'react';

import { formatCost } from '@/components/chat/work-status/subagentCost';
import { useSubagentCostRollup } from '@/components/chat/work-status/useSubagentCostRollup';
import { AgentLogo } from '@/components/icon/AgentLogo';
import { SessionCardFoot, SessionCardHead, SessionCardPlanLine, SessionCardQuestion } from '@/components/session-card/SessionCard';
import { SessionCardBody } from '@/components/session-card/SessionCardBody';
import { SessionCardSkeleton } from '@/components/session-card/SessionCardSkeleton';
import { useSessionCard, useSessionCardPull } from '@/components/session-card/useSessionCard';
import { toast } from '@/components/ui';
import { Button, ButtonFeedback } from '@/components/ui/button';
import { usePeekedSessionMessages } from '@/hooks/usePeekedSessionMessages';
import { agentLabelById } from '@/lib/agentLabel';
import { useI18n } from '@/lib/i18n';
import { assistantErrorNotice } from '@/lib/messages/assistantError';
import type { Session } from '@/lib/opencode/model';
import { requestMessageFocus } from '@/lib/router/messageFocus';
import { sessionCardStateOf } from '@/lib/sessionCard/state';
import { readSessionWords } from '@/lib/sessionCard/words';
import { readLastAssistantIdentity, resolveSessionIdentity } from '@/lib/sessionIdentity';
import { selectConfigAgentsForDirectory, useConfigStore } from '@/stores/useConfigStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionTurnActivity } from '@/sync/global-session-status';
import { retryFailedTurn } from '@/sync/retry-turn';
import { PetCard, PetCardTitle } from './PetCard';

const TryAgain: React.FC<{ sessionId: string; directory: string }> = ({ sessionId, directory }) => {
  const { t } = useI18n();
  const [isRetrying, setIsRetrying] = React.useState(false);
  const retry = () => {
    setIsRetrying(true);
    retryFailedTurn(sessionId, directory).catch(() => {
      setIsRetrying(false);
      toast.error(t('chat.pets.retryFailed'));
    });
  };
  return (
    <Button type="button" variant="secondary" size="xs" className="self-start" disabled={isRetrying} aria-busy={isRetrying} onClick={retry}>
      <ButtonFeedback state={isRetrying ? 'pending' : null}>{t('chat.sharedPage.retry')}</ButtonFeedback>
    </Button>
  );
};

export const MainAgentCard: React.FC<{ session: Session; directory: string; onLeave: () => void }> = ({ session, directory, onLeave }) => {
  const { t } = useI18n();
  const { id } = session;
  const { records, isLoaded, hasFailed } = usePeekedSessionMessages(id, directory);
  const words = React.useMemo(() => (isLoaded ? readSessionWords([...records].reverse()) : undefined), [isLoaded, records]);
  const card = sessionCardStateOf(session, { blocking: null, activity: useSessionTurnActivity(id), unread: false });
  const { plan, steps, reply, question } = useSessionCard({ session, state: card, words, asked: null, showsWholeReply: true });
  const pull = useSessionCardPull(session);

  const providers = useConfigStore((state) => state.providers);
  const agents = useConfigStore((state) => selectConfigAgentsForDirectory(state, directory));
  const { totalCost } = useSubagentCostRollup(id);
  const { agent, modelName, effort } = resolveSessionIdentity({ session, providers, fallback: readLastAssistantIdentity(records.map(({ info }) => info)) });
  const subtitle = [
    agent ? agentLabelById(agents, agent, t) : null,
    [modelName, effort].filter(Boolean).join(' / '),
    totalCost ? formatCost(totalCost) : null,
  ].filter(Boolean).join(' · ');

  const lastAnswer = card.look === 'failed' ? records.filter(({ info }) => info.role === 'assistant').at(-1)?.info : undefined;
  const error = lastAnswer ? assistantErrorNotice(lastAnswer)?.text : undefined;
  const showError = () => {
    if (!lastAnswer) return;
    onLeave();
    requestMessageFocus(id, lastAnswer.id);
  };
  const openChanges = () => {
    onLeave();
    useUIStore.getState().openContextPanelTab(directory, { mode: 'diff', diffScope: 'turn' });
  };

  return (
    <PetCard look={card.look}>
      <SessionCardHead
        session={session}
        subtitle={subtitle}
        icon={<AgentLogo agent={agent} />}
        title={<PetCardTitle>{session.title?.trim() || t('sessions.sidebar.session.untitled')}</PetCardTitle>}
      />
      <SessionCardPlanLine plan={plan} />
      {!isLoaded && !hasFailed ? <SessionCardBody plan={null}><SessionCardSkeleton /></SessionCardBody> : (
        <SessionCardBody asked={words?.asked} plan={plan} steps={question === null ? steps : []} reply={error ? undefined : reply}>
          {error ? <button type="button" dir="auto" onClick={showError} className="session-card-reply cursor-pointer rounded-sm oc-ui-start-align text-start outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--interactive-focus-ring)]">{error}</button> : null}
          {hasFailed ? <span role="status" className="text-muted-foreground">{t('header.sessionTabs.peek.loadFailed')}</span> : null}
          {words && records.length === 0 ? <span className="text-muted-foreground">{t('chat.timeline.empty.session')}</span> : null}
          {card.look === 'failed' && !session.revert ? <TryAgain sessionId={id} directory={directory} /> : null}
        </SessionCardBody>
      )}
      {question === null ? null : <SessionCardQuestion text={question} request={card.request} />}
      <SessionCardFoot session={session} state={card} pull={pull} totals={words?.totals} showsSteps onOpenFiles={openChanges} />
    </PetCard>
  );
};
