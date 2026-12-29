import React from 'react';
import { subscribeOpenchamberEvents } from '@/lib/openchamberEvents';
import { openStartedSessionTab } from '@/lib/sessionTabs';

export const useStartedSessionTabs = (): void => {
  React.useEffect(() => subscribeOpenchamberEvents((event) => {
    if (event.type === 'session-created' && event.startedBySessionId) openStartedSessionTab(event.sessionId, event.startedBySessionId, event.startedByDirectory);
  }), []);
};
