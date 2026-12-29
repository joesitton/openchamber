import { useFreshestSourceControlVisualSummaryForBranch } from '@/stores/useGitHubPrStatusStore';
import type { Session } from '@/lib/opencode/model';
import { useRefLines } from '../sessions/useSessionRefLines';
import type { SessionGroup } from '../types';
import { normalizePath } from '../utils';

const NO_SESSIONS: readonly Session[] = [];

export const useGroupRefs = (group: SessionGroup, sessions: readonly Session[], enabled: boolean) => {
  const reads = enabled && !group.isMain && !group.isArchivedBucket;
  const directory = reads ? normalizePath(group.directory ?? null) : null;
  const prSummary = useFreshestSourceControlVisualSummaryForBranch(directory, directory ? group.branch?.trim() || null : null);
  return {
    prColor: prSummary ? `var(--pr-${prSummary.visualState})` : undefined,
    lines: useRefLines(reads ? sessions : NO_SESSIONS, prSummary),
  };
};
