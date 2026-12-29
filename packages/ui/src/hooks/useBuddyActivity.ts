import React from 'react';

import { activityOfTool, type BuddyState, type LatestCall } from '@/components/chat/buddies/buddyState';
import { readLatestTool } from '@/components/chat/work-status/subagentActivity';
import type { ToolPart } from '@/lib/opencode/model';
import { useDirectorySync } from '@/sync/sync-context';
import type { State } from '@/sync/types';
import { useShownActivity } from './useShownActivity';

const encodeCall = (part: ToolPart): string => {
  const call: LatestCall = { id: part.id, activity: activityOfTool(part.tool), running: part.state.status === 'running' || part.state.status === 'pending' };
  return JSON.stringify(call);
};

const decodeCall = (encoded: string): LatestCall | null => {
  if (!encoded) return null;
  const call: LatestCall = JSON.parse(encoded);
  return call;
};

type Agent = { id: string; state: BuddyState | null; running: boolean };

export const useBuddyActivity = ({ id, state, running }: Agent, directory: string | null): BuddyState => {
  const encoded = useDirectorySync(
    React.useCallback((store: State) => {
      const part = running ? readLatestTool(store.message[id], store.part) : null;
      return part ? encodeCall(part) : '';
    }, [id, running]),
    directory ?? undefined,
  );
  const activity = useShownActivity(id, decodeCall(encoded));
  const [lastKnown, setLastKnown] = React.useState<BuddyState>(state ?? 'think');
  if (state && state !== lastKnown) setLastKnown(state);
  return lastKnown === 'think' && running ? activity : lastKnown;
};
