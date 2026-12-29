import type { SessionGroup, SessionNode } from '../types';
import { isGroupWork } from './sidebarWorks';

export type SoleSession = { node: SessionNode; expansionKey: string; expandable: boolean };

export const soleSessionNode = (
  group: SessionGroup,
  listed: readonly SessionNode[],
  holdsMore: { drafts: boolean; folders: boolean; run: (sessionId: string) => boolean },
): SessionNode | null => {
  const node = listed[0];
  if (!node || listed.length > 1 || group.sessions.length > 1 || !isGroupWork(group)) return null;
  return holdsMore.drafts || holdsMore.folders || holdsMore.run(node.session.id) ? null : node;
};
