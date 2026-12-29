import { compareSessionsByLifecycleOrder, EMPTY_SESSION_ORDER_RANKS } from '@/sync/session-ordering';
import { getSessionPinTime } from '@/lib/sessionPins';
import type { SessionFoldersMap } from '@/stores/useSessionFoldersStore';
import type { WorktreeInFolder } from './sessionSidebarEntries';
import { getSessionFolderScopes } from './sessions/sessionFolderIdentity';
import type { SessionNode, WorktreePin } from './types';
import { projectsSessionRows } from './works/sidebarWorks';

export const compareNodes = (
  left: SessionNode,
  right: SessionNode,
  pinnedSessionIds: Set<string>,
  sessionOrderIndex: ReadonlyMap<string, number>,
): number => {
  const leftIndex = sessionOrderIndex.get(left.session.id);
  const rightIndex = sessionOrderIndex.get(right.session.id);
  if (leftIndex !== undefined || rightIndex !== undefined) {
    if (leftIndex === undefined) return 1;
    if (rightIndex === undefined) return -1;
    if (leftIndex !== rightIndex) return leftIndex - rightIndex;
  }
  return compareSessionsByLifecycleOrder(left.session, right.session, pinnedSessionIds, EMPTY_SESSION_ORDER_RANKS);
};

export const orderRootNodes = (
  nodes: readonly SessionNode[],
  pinnedSessionIds: Set<string>,
  sessionOrderIndex: ReadonlyMap<string, number>,
  worktreePins: ReadonlyMap<string, WorktreePin> | undefined,
): SessionNode[] => {
  const pinnedAt = (node: SessionNode): number => (
    getSessionPinTime(pinnedSessionIds, node.session) ?? worktreePins?.get(node.session.id)?.at ?? 0
  );
  return [...nodes].sort((left, right) => pinnedAt(right) - pinnedAt(left) || compareNodes(left, right, pinnedSessionIds, sessionOrderIndex));
};

export const splitSessionWorktrees = (worktrees: readonly WorktreeInFolder[], sessionRows: boolean | undefined) => {
  const grouped: WorktreeInFolder[] = [];
  const ungrouped: WorktreeInFolder[] = [];
  for (const worktree of worktrees) (projectsSessionRows(worktree.group, sessionRows === true) ? ungrouped : grouped).push(worktree);
  return { grouped, ungrouped };
};

export const collectUnfiledRoots = (worktrees: readonly WorktreeInFolder[], foldersMap: SessionFoldersMap) => {
  const nodes: SessionNode[] = [];
  const worktreeByRootId = new Map<string, WorktreeInFolder>();
  for (const worktree of worktrees) {
    const filed = new Set(getSessionFolderScopes(worktree.group).flatMap(({ scopeKey }) => (foldersMap[scopeKey] ?? []).flatMap((folder) => folder.sessionIds)));
    for (const node of worktree.group.sessions) {
      if (filed.has(node.session.id)) continue;
      nodes.push(node);
      worktreeByRootId.set(node.session.id, worktree);
    }
  }
  return { nodes, worktreeByRootId };
};
