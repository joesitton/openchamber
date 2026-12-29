import React from 'react';

import { useFetchedSessionMessageParts } from '@/hooks/useFetchedSessionMessageParts';
import { useDirectorySync } from '@/sync/directory-sync-hooks';
import type { State } from '@/sync/types';
import type { PermissionRequest } from '@/types/permission';
import { useChatTranscriptDirectory } from './chatColumnSession';
import { shellCommandOfCall } from './permissionSummary';

export const useSourceShellCommand = (permission: PermissionRequest): string | undefined => {
  const directory = useChatTranscriptDirectory();
  const source = permission.source?.type === 'tool' ? permission.source : undefined;
  const messageID = source?.messageID;
  const callID = source?.id;
  const stored = useDirectorySync(
    React.useCallback((state: State) => (
      messageID && callID ? shellCommandOfCall(state.part[messageID], callID) : null
    ), [callID, messageID]),
    directory ?? undefined,
  );
  const fetchedParts = useFetchedSessionMessageParts(permission.sessionID, messageID, directory, stored === undefined);
  const command = stored === undefined && callID ? shellCommandOfCall(fetchedParts, callID) : stored;
  return command ?? undefined;
};
