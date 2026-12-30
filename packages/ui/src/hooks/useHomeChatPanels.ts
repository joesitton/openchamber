import React from 'react';
import { homeExitOfClick, registerHomeChatExit } from '@/lib/home/homeChatExit';
import { runNextTask } from '@/lib/timing/runNextTask';
import { useUIStore } from '@/stores/useUIStore';

export function useHomeChatPanels(sessionId: string, openFull: () => void): () => void {
  const exitOfClickRef = React.useRef<(() => void) | null>(null);
  React.useEffect(() => registerHomeChatExit({ sessionId, openFull }), [openFull, sessionId]);
  React.useEffect(() => useUIStore.subscribe((state, previous) => {
    const leaveHome = exitOfClickRef.current;
    if (state.contextPanelByDirectory === previous.contextPanelByDirectory || !leaveHome) return;
    exitOfClickRef.current = null;
    leaveHome();
  }), []);
  return React.useCallback(() => {
    exitOfClickRef.current = homeExitOfClick();
    runNextTask(() => { exitOfClickRef.current = null; });
  }, []);
}
