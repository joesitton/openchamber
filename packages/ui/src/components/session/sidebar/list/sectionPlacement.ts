import type { Session } from '@/lib/opencode/model';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { isChatDirectoryPath } from '@/lib/chatDirectories';
import type { RemoteSessionsByScope } from '@/lib/sessionFolders/remoteSessions';
import { CHATS_PLACE } from '@/lib/sidebarSections';
import type { SessionDraft } from '@/stores/useSessionDraftsStore';
import type { ProjectSection } from '../projects/sessionProjectRender';
import { isPathWithinProject, normalizePath } from '../utils';
import { isGroupWork, type SidebarWorkRef } from '../works/sidebarWorks';

type ZoneWorks = { pinned: readonly Session[]; pinnedWorktrees: readonly SidebarWorkRef[]; work: readonly SidebarWorkRef[] };

const EMPTY_ZONE_WORKS: ZoneWorks = { pinned: [], pinnedWorktrees: [], work: [] };
const EMPTY_IDS: ReadonlySet<string> = new Set();

export const placeDrafts = (drafts: readonly SessionDraft[], sections: readonly ProjectSection[], showOtherMachines: boolean) => {
  const byGroupKey = new Map<string, SessionDraft[]>();
  const rootDrafts: Array<{ draft: SessionDraft; projectId: string }> = [];
  for (const draft of drafts) {
    const directory = normalizePath(draft.directory);
    if (!directory || (!showOtherMachines && nodeIdOfLocation(directory))) continue;
    const section = sections.find((entry) => entry.project.id === draft.projectId)
      ?? sections
        .filter((entry) => isPathWithinProject(directory, entry.project.normalizedPath))
        .sort((left, right) => right.project.normalizedPath.length - left.project.normalizedPath.length)[0];
    if (!section) continue;
    const worktreeGroup = section.groups.find((group) => isGroupWork(group) && isPathWithinProject(directory, group.directory));
    const group = worktreeGroup ?? section.groups.find((entry) => entry.isMain);
    if (!group) continue;
    const groupKey = `${section.project.id}:${group.id}`;
    byGroupKey.set(groupKey, [...(byGroupKey.get(groupKey) ?? []), draft]);
    if (!worktreeGroup) rootDrafts.push({ draft, projectId: section.project.id });
  }
  return { byGroupKey, rootDrafts };
};

export const collectZoneWorks = (
  membership: { pinned: readonly SidebarWorkRef[]; work: readonly SidebarWorkRef[] },
  sessionById: ReadonlyMap<string, Session>,
): ZoneWorks => {
  const pinned = membership.pinned.flatMap((ref) => {
    if (ref.kind !== 'session') return [];
    const session = sessionById.get(ref.rootSessionId);
    return session ? [session] : [];
  });
  const pinnedWorktrees = membership.pinned.filter((ref) => ref.kind === 'group');
  if (pinned.length === 0 && pinnedWorktrees.length === 0 && membership.work.length === 0) return EMPTY_ZONE_WORKS;
  return { pinned, pinnedWorktrees, work: membership.work };
};

type SectionCandidates = Record<'pinned' | 'work' | 'all', readonly SidebarWorkRef[]>;

export const candidatesInPlace = ({ pinned, work, all }: SectionCandidates, place: string) => {
  const inPlace = (ref: SidebarWorkRef): boolean => (
    place === CHATS_PLACE ? ref.kind === 'session' && ref.chat === true : ref.projectId === place
  );
  return { pinned: pinned.filter(inPlace), work: work.filter(inPlace), all: all.filter(inPlace) };
};

export const remoteSessionsInPlace = (
  remote: RemoteSessionsByScope | undefined,
  place: string | null,
  sections: readonly ProjectSection[],
): RemoteSessionsByScope | undefined => {
  if (!remote || place === null) return remote;
  if (place === CHATS_PLACE) return new Map([...remote].filter(([scopeKey]) => isChatDirectoryPath(scopeKey)));
  const groups = sections.find((section) => section.project.id === place)?.groups ?? [];
  const scopeKeys = new Set(groups.flatMap((group) => [group.folderScopeKey, ...(group.folderScopes ?? []).map((scope) => scope.scopeKey)]));
  return new Map([...remote].filter(([scopeKey]) => scopeKeys.has(scopeKey)));
};

export const collectMovedRows = (
  candidates: SectionCandidates,
  claimedKeys: ReadonlySet<string>,
) => {
  const sessionIds: string[] = [];
  const groupKeys: string[] = [];
  const seen = new Set<string>();
  for (const ref of [...candidates.pinned, ...candidates.work, ...candidates.all]) {
    if (seen.has(ref.key) || !claimedKeys.has(ref.key)) continue;
    seen.add(ref.key);
    if (ref.kind === 'session') sessionIds.push(ref.rootSessionId);
    else groupKeys.push(ref.key);
  }
  return {
    movedSessionIds: sessionIds.length > 0 ? new Set(sessionIds) : EMPTY_IDS,
    movedGroupKeys: groupKeys.length > 0 ? new Set(groupKeys) : EMPTY_IDS,
  };
};
