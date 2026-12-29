import React from 'react';

import type { Session } from '@/lib/opencode/model';
import { findAnsweringModelKey, findSessionModelKey, limitsForAnsweringModel } from '@/lib/routing/contextWindowLimits';
import { useConfigStore } from '@/stores/useConfigStore';
import { findLatestContextFill } from '@/stores/utils/tokenUtils';
import { useDirectorySync } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { DEFAULT_CONTEXT_LIMIT } from './contextUsage';

export const useSubagentContextPercent = (child: Session, directory: string | null): number | null => {
  const providers = useConfigStore((state) => state.providers);
  const tokens = useDirectorySync(
    React.useCallback((state: State) => {
      const fill = findLatestContextFill(state.message[child.id] ?? []);
      return fill?.state === 'measured' ? fill.totalTokens : 0;
    }, [child.id]),
    directory ?? undefined,
  );
  const answeringKey = useDirectorySync(
    React.useCallback((state: State) => findAnsweringModelKey(state.message[child.id] ?? []), [child.id]),
    directory ?? undefined,
  );
  const sessionKey = findSessionModelKey(child);
  if (tokens <= 0) return null;
  const limit = limitsForAnsweringModel(answeringKey, providers).context
    || limitsForAnsweringModel(sessionKey, providers).context
    || DEFAULT_CONTEXT_LIMIT;
  return (tokens / limit) * 100;
};
