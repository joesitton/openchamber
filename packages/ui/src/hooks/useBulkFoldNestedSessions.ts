import React from 'react';
import type { Session } from '@/lib/opencode/model';
import { NESTED_CONTEXTS, nestedExpansionKeys } from '@/hooks/useRevealNestedSessions';
import { runExpansionKey } from '@/components/session/sidebar/sessionSidebarRowModel';

export const useBulkFoldNestedSessions = ({ bulkFold, childrenMap, runs, expandParents, collapseParents }: {
  bulkFold: { expanded: boolean } | null;
  childrenMap: ReadonlyMap<string, readonly Session[]>;
  runs: ReadonlyMap<string, unknown>;
  expandParents: (keys: readonly string[]) => void;
  collapseParents: () => void;
}): void => {
  const applied = React.useRef(bulkFold);
  React.useEffect(() => {
    if (!bulkFold || applied.current === bulkFold) return;
    applied.current = bulkFold;
    if (!bulkFold.expanded) {
      collapseParents();
      return;
    }
    expandParents([
      ...nestedExpansionKeys([...childrenMap.keys()]),
      ...[...runs.keys()].flatMap((key) => NESTED_CONTEXTS.map((context) => runExpansionKey(context, key))),
    ]);
  }, [bulkFold, childrenMap, collapseParents, expandParents, runs]);
};
