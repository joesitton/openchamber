import { useUIStore } from '@/stores/useUIStore';

type HomeChatExit = { sessionId: string; openFull: () => void };

let mounted: HomeChatExit | null = null;

export const registerHomeChatExit = (exit: HomeChatExit): (() => void) => {
  mounted = exit;
  return () => {
    if (mounted === exit) mounted = null;
  };
};

const shownExit = (): HomeChatExit | null => (useUIStore.getState().isHomeOpen ? mounted : null);

export const homeChatSessionId = (): string | null => shownExit()?.sessionId ?? null;

export const homeExitOfClick = (): (() => void) => {
  const clickedIn = homeChatSessionId();
  return () => {
    const shown = shownExit();
    if (shown && shown.sessionId === clickedIn) shown.openFull();
  };
};
