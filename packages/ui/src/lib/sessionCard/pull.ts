import { getLinkedSidebarChanges } from '@/lib/linkedIssues';
import type { Session } from '@/lib/opencode/model';
import type { RepositoryUrlMatcher } from '@/lib/source-control/repositoryUrlMatcher';
import { repositoryThread } from '@/lib/trackedItems/fromLinks';
import type { PrVisualSummary } from '@/stores/useGitHubPrStatusStore';

export type SessionCardPullMark = 'passed' | 'running' | 'failed' | 'conflict';
export type SessionCardPull = { provider: string | null; number: number; mark: SessionCardPullMark | null };

const markOf = ({ mergeableState, visualState, checks }: PrVisualSummary): SessionCardPullMark | null => {
  if (mergeableState === 'dirty' || (visualState === 'blocked' && checks?.state !== 'failure')) return 'conflict';
  switch (checks?.state) {
    case 'failure': return 'failed';
    case 'pending': return 'running';
    case 'success': return 'passed';
    default: return null;
  }
};

export const sessionCardPullOf = (prs: readonly PrVisualSummary[]): SessionCardPull | null => {
  const open = prs.filter(({ prState }) => prState === 'open').map((pr) => ({ provider: pr.provider, number: pr.number, mark: markOf(pr) }));
  return open.find(({ mark }) => mark === 'failed' || mark === 'conflict') ?? open[0] ?? null;
};

export const linkedPullsOf = (session: Session, urlMatcher: RepositoryUrlMatcher) => (
  getLinkedSidebarChanges(session, urlMatcher).flatMap(({ repository, url, title }) => (
    repository ? [{ item: repositoryThread('pull', repository), url, title }] : []
  ))
);
