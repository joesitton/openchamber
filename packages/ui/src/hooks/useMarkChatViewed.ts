import React from 'react';
import { markSessionViewed } from '@/sync/notification-store';
import { setExternallyViewedSession } from '@/sync/sync-context';

const REPEAT_MS = 10_000;

/** Counts a session shown outside the main chat as seen, while the window has the user's attention. */
export function useMarkChatViewed(sessionId: string | null, directory: string | null): void {
  React.useEffect(() => {
    if (!directory || !sessionId || typeof window === 'undefined') return;

    const mark = () => {
      if (document.visibilityState === 'hidden' || !document.hasFocus()) {
        setExternallyViewedSession(directory, sessionId, false);
        return;
      }
      markSessionViewed(sessionId);
      setExternallyViewedSession(directory, sessionId, true);
    };

    mark();
    const interval = window.setInterval(mark, REPEAT_MS);
    window.addEventListener('focus', mark);
    window.addEventListener('blur', mark);
    document.addEventListener('visibilitychange', mark);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', mark);
      window.removeEventListener('blur', mark);
      document.removeEventListener('visibilitychange', mark);
      setExternallyViewedSession(directory, sessionId, false);
    };
  }, [directory, sessionId]);
}
