import React from 'react';
import { useSessionMessageRecords, useSessionRenderable } from '@/sync/sync-context';
import { useSyncRuntime } from '@/sync/sync-runtime-context';

export function usePeekedSessionMessages(sessionID: string, directory: string) {
  const { messageLoader } = useSyncRuntime();
  const [hasSettled, setHasSettled] = React.useState(false);
  React.useEffect(() => {
    let isShown = true;
    const target = { directory, sessionID };
    const release = messageLoader.retainSessionHistory(target, 'rendered');
    void messageLoader.ensure(target, { reason: 'reactive' })
      .catch(() => undefined)
      .then(() => { if (isShown) setHasSettled(true); });
    return () => {
      isShown = false;
      release();
    };
  }, [directory, messageLoader, sessionID]);
  const isLoaded = useSessionRenderable(sessionID, directory);
  const records = useSessionMessageRecords(sessionID, directory);
  return { records, isLoaded, hasFailed: hasSettled && !isLoaded };
}
