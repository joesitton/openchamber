import React from 'react';
import { everyDelay } from '@/lib/timing/everyDelay';
import { markSessionViewed } from '@/sync/notification-store';
import { setExternallyViewedSession } from '@/sync/sync-context';

const REPEAT_MS = 10_000;

export function useMarkChatViewed(sessionId: string | null, directory: string | null): void {
  React.useEffect(() => {
    if (!directory || !sessionId) return;

    const mark = () => {
      if (document.visibilityState === 'hidden' || !document.hasFocus()) {
        setExternallyViewedSession(directory, sessionId, false);
        return;
      }
      markSessionViewed(sessionId);
      setExternallyViewedSession(directory, sessionId, true);
    };

    mark();
    const stopRepeating = everyDelay(REPEAT_MS, mark);
    window.addEventListener('focus', mark);
    window.addEventListener('blur', mark);
    document.addEventListener('visibilitychange', mark);

    return () => {
      stopRepeating();
      window.removeEventListener('focus', mark);
      window.removeEventListener('blur', mark);
      document.removeEventListener('visibilitychange', mark);
      setExternallyViewedSession(directory, sessionId, false);
    };
  }, [directory, sessionId]);
}
