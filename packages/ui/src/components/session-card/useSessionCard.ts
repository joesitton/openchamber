import React from 'react';
import { useLoadSessionTodos } from '@/components/chat/work-status/useLoadSessionTodos';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { getCurrentSessionAssist } from '@/lib/sessionAssistMetadata';
import { sessionPlanOf } from '@/lib/sessionCard/plan';
import { linkedPullsOf, sessionCardPullOf, type SessionCardPull } from '@/lib/sessionCard/pull';
import type { SessionCardState } from '@/lib/sessionCard/state';
import { lastStepsOf } from '@/lib/sessionCard/steps';
import type { SessionWords } from '@/lib/sessionCard/words';
import { useRepositoryUrlMatcher } from '@/lib/source-control/repositoryUrlMatcher';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionTodos, useSessionTodosAwaited } from '@/stores/useSessionTodosStore';
import { useTrackedPullVisualSummaries } from '@/stores/useTrackedItemsStore';
import { useSessionLiveWorkStore } from '@/sync/session-live-work';

export const asSentence = (text: string, locale: string): string => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

export function useSessionCard({ session, state: { look, activity }, words, asked, showsWholeReply = false }: {
  session: Session;
  state: SessionCardState;
  words: SessionWords | undefined;
  asked: string | null | undefined;
  showsWholeReply?: boolean;
}) {
  const { t, locale } = useI18n();
  const asks = look === 'asks';
  const hasPlan = activity !== null || asks;
  useLoadSessionTodos(session.id, resolveGlobalSessionDirectory(session) ?? session.directory, hasPlan);
  const todos = useSessionTodos(session.id);
  const awaitsTodos = useSessionTodosAwaited(session.id);
  const calls = useSessionLiveWorkStore((state) => (activity === 'running' ? state.tools.get(session.id) : undefined));
  const isOfEarlierTurn = activity === 'running' && words?.turnEnded === true;
  const said = words?.said ?? '';
  const reply = showsWholeReply || words?.replyIsError ? words?.reply : said || words?.reply;
  const question = () => asked || getCurrentSessionAssist(session)?.quote || said || asSentence(t('overview.reason.question'), locale);
  return {
    plan: hasPlan ? sessionPlanOf(todos) : null,
    steps: activity === null ? [] : lastStepsOf(isOfEarlierTurn ? [] : words?.steps ?? [], calls),
    reply: activity === null ? reply || (look === 'failed' ? asSentence(t('overview.reason.error'), locale) : '') : '',
    question: asks ? question() : null,
    awaitsPlan: awaitsTodos && hasPlan,
  };
}

export function useSessionCardPull(session: Session): SessionCardPull | null {
  const urlMatcher = useRepositoryUrlMatcher();
  const links = React.useMemo(() => linkedPullsOf(session, urlMatcher), [session, urlMatcher]);
  const summaries = useTrackedPullVisualSummaries(links);
  return React.useMemo(() => sessionCardPullOf(summaries.filter((summary) => summary !== null)), [summaries]);
}
