import React from 'react';
import { useSessionMessageRecords, useSessionRenderable } from '@/sync/sync-context';
import { useSyncRuntime } from '@/sync/sync-runtime-context';
import { useSync } from '@/sync/use-sync';

export function usePeekedSessionMessages(sessionID: string, directory: string) {
  const { messageLoader } = useSyncRuntime();
  const { ensureSessionRenderable } = useSync();
  const [hasSettled, setHasSettled] = React.useState(false);
  React.useEffect(
    () => messageLoader.retainSessionHistory({ directory, sessionID }, 'rendered'),
    [directory, messageLoader, sessionID],
  );
  React.useEffect(() => {
    let isShown = true;
    void ensureSessionRenderable(sessionID, false, directory)
      .catch(() => undefined)
      .then(() => { if (isShown) setHasSettled(true); });
    return () => { isShown = false; };
  }, [directory, ensureSessionRenderable, sessionID]);
  const isLoaded = useSessionRenderable(sessionID, directory);
  const records = useSessionMessageRecords(sessionID, directory);
  return { records, isLoaded, hasFailed: hasSettled && !isLoaded };
}
