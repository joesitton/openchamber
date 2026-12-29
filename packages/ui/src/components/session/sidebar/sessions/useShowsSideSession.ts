import { useRightSlotStore } from '@/components/layout/rightSlot';
import type { SessionNode } from '../types';
import { collectHiddenRowSessionIds } from './sessionNodeItemUtils';

export const useShowsSideSession = (node: SessionNode, isExpanded: boolean, showSubagentSessions: boolean): boolean => (
  useRightSlotStore(({ sideSessionId }) => sideSessionId !== null && (
    sideSessionId === node.session.id || collectHiddenRowSessionIds(node, isExpanded, showSubagentSessions).has(sideSessionId)
  ))
);
