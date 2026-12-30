import React from 'react';
import { homeExitOfClick, registerHomeChatExit } from '@/lib/home/homeChatExit';
import { runNextTask } from '@/lib/timing/runNextTask';
import { useUIStore } from '@/stores/useUIStore';

export function useHomeChatPanels(sessionId: string, openFull: () => void, shown: 'always' | 'onClick' = 'always'): () => void {
  const exitOfClickRef = React.useRef<(() => void) | null>(null);
  const unregisterRef = React.useRef<(() => void) | null>(null);
  const openFullRef = React.useRef(openFull);
  openFullRef.current = openFull;
  const register = React.useCallback(() => {
    unregisterRef.current?.();
    unregisterRef.current = registerHomeChatExit({ sessionId, openFull: () => openFullRef.current() });
  }, [sessionId]);
  React.useEffect(() => {
    if (shown === 'always') register();
    return () => {
      unregisterRef.current?.();
      unregisterRef.current = null;
    };
  }, [register, shown]);
  React.useEffect(() => useUIStore.subscribe((state, previous) => {
    const leaveHome = exitOfClickRef.current;
    if (state.contextPanelByDirectory === previous.contextPanelByDirectory || !leaveHome) return;
    exitOfClickRef.current = null;
    leaveHome();
  }), []);
  return React.useCallback(() => {
    if (shown === 'onClick') register();
    exitOfClickRef.current = homeExitOfClick();
    runNextTask(() => { exitOfClickRef.current = null; });
  }, [register, shown]);
}
