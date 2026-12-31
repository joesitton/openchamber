import React from 'react';
import { useI18n } from '@/lib/i18n';
import { getLinkedSidebarChanges, getLinkedSidebarIssues, type LinkedSidebarChange, type LinkedSidebarIssue } from '@/lib/linkedIssues';
import type { Session } from '@/lib/opencode/model';
import { formatChangeRequestReference } from '@/lib/source-control/providers/terminology';
import { useRepositoryUrlMatcher } from '@/lib/source-control/repositoryUrlMatcher';
import { linkedWorkItem, repositoryThread } from '@/lib/trackedItems/fromLinks';
import { useFreshestSourceControlVisualSummaryForBranch, type PrVisualSummary } from '@/stores/useGitHubPrStatusStore';
import { useTrackedIssueStates, useTrackedPullVisualSummaries, useTrackedWorkItemStates } from '@/stores/useTrackedItemsStore';
import type { WorktreeMetadata } from '@/types/worktree';
import { getPrStatusLabel } from '../prStatusLabel';
import { resolveSessionPrLookup } from './sessionNodeItemUtils';
import { buildSessionIssueItems, combineSessionPrSummaries, findLinkedPrsWithoutState } from './sessionPrSummaries';
import type { SidebarRefLink } from './SidebarRefLinks';

const EMPTY_LINKED_SIDEBAR_ISSUES: readonly LinkedSidebarIssue[] = [];
const EMPTY_LINKED_SIDEBAR_CHANGES: readonly LinkedSidebarChange[] = [];

export type SessionRefLine = SidebarRefLink;

const NO_SESSIONS: readonly Session[] = [];

const linkedByKey = <T extends { key: string }>(sessions: readonly Session[], empty: readonly T[], linksOf: (session: Session) => readonly T[]): readonly T[] => {
  const byKey = new Map<string, T>();
  for (const session of sessions) {
    for (const link of linksOf(session)) if (!byKey.has(link.key)) byKey.set(link.key, link);
  }
  return byKey.size > 0 ? [...byKey.values()] : empty;
};

export function useSessionRefLines(session: Session, worktree: WorktreeMetadata | null | undefined, isVSCode: boolean): SessionRefLine[] {
  const prLookup = React.useMemo(() => resolveSessionPrLookup(worktree, isVSCode), [isVSCode, worktree]);
  const branchPrSummary = useFreshestSourceControlVisualSummaryForBranch(prLookup?.directory ?? null, prLookup?.branch ?? null);
  const sessions = React.useMemo(() => (isVSCode ? NO_SESSIONS : [session]), [isVSCode, session]);
  return useRefLines(sessions, branchPrSummary);
}

export function useRefLines(sessions: readonly Session[], branchPrSummary: PrVisualSummary | null): SessionRefLine[] {
  const { t } = useI18n();
  const urlMatcher = useRepositoryUrlMatcher();
  const linkedChanges = React.useMemo(
    () => linkedByKey(sessions, EMPTY_LINKED_SIDEBAR_CHANGES, (session) => getLinkedSidebarChanges(session, urlMatcher)),
    [sessions, urlMatcher],
  );
  const repositoryChangeLinks = React.useMemo(
    () => linkedChanges.flatMap((change) => (change.repository ? [{ item: repositoryThread('pull', change.repository), url: change.url, title: change.title }] : [])),
    [linkedChanges],
  );
  const repositoryChangeVisuals = useTrackedPullVisualSummaries(repositoryChangeLinks);
  const prSummaries = React.useMemo(
    () => combineSessionPrSummaries(
      branchPrSummary,
      repositoryChangeVisuals.filter((summary): summary is PrVisualSummary => summary !== null),
    ),
    [branchPrSummary, repositoryChangeVisuals],
  );
  const linkedPrsWithoutState = React.useMemo(
    () => findLinkedPrsWithoutState(linkedChanges, prSummaries),
    [linkedChanges, prSummaries],
  );
  const uncolouredChanges = React.useMemo(() => linkedChanges.filter((change) => !change.repository), [linkedChanges]);
  const linkedIssues = React.useMemo(
    () => linkedByKey(sessions, EMPTY_LINKED_SIDEBAR_ISSUES, (session) => getLinkedSidebarIssues(session, urlMatcher)),
    [sessions, urlMatcher],
  );
  const repositoryIssueItems = React.useMemo(
    () => linkedIssues.flatMap((issue) => (issue.source === 'repository' ? [repositoryThread(issue.ref.thread, issue.ref)] : [])),
    [linkedIssues],
  );
  const repositoryIssueStates = useTrackedIssueStates(repositoryIssueItems);
  const linkedWorkItems = React.useMemo(
    () => linkedIssues.flatMap((issue) => (issue.source === 'tracker'
      ? [linkedWorkItem(issue)]
      : [])),
    [linkedIssues],
  );
  const linkedWorkItemStates = useTrackedWorkItemStates(linkedWorkItems);
  return React.useMemo((): SessionRefLine[] => {
    const summaryLines = prSummaries.map((summary): SessionRefLine => {
      const descriptor = urlMatcher.descriptorOf(summary.provider ?? '');
      const label = getPrStatusLabel(summary, descriptor.terminology.changeRequest, t);
      const reference = formatChangeRequestReference(descriptor, summary.number);
      return {
        key: `${summary.provider ?? ''}:${summary.repo?.owner ?? ''}/${summary.repo?.repo ?? ''}#${summary.number}`,
        icon: 'git-pull-request',
        label: reference,
        color: `var(--pr-${summary.visualState})`,
        url: summary.url,
        title: summary.title,
        status: label,
        text: label ? `${reference} · ${label}` : reference,
      };
    });
    const otherLines = [...linkedPrsWithoutState, ...uncolouredChanges].map((change): SessionRefLine => ({
      key: change.key,
      icon: 'git-pull-request',
      label: change.identifier,
      url: change.url,
      title: change.title,
      text: change.identifier,
    }));
    const issueLines = buildSessionIssueItems(linkedIssues, repositoryIssueStates, linkedWorkItemStates).map((item): SessionRefLine => ({
      key: item.key,
      icon: item.icon,
      label: item.label,
      color: item.color ?? undefined,
      url: item.url,
      title: item.title,
      status: item.statusKey ? t(item.statusKey) : item.statusText,
      text: item.statusKey ? `${item.label} · ${t(item.statusKey)}` : item.statusText ? `${item.label} · ${item.statusText}` : item.label,
    }));
    return [...summaryLines, ...otherLines, ...issueLines];
  }, [linkedIssues, linkedWorkItemStates, linkedPrsWithoutState, prSummaries, repositoryIssueStates, t, uncolouredChanges, urlMatcher]);
}
