import React from 'react';
import { useWaitingTabIds } from '@/components/layout/sessionTabRequests';
import { waitingTabsPerSide } from '@/components/layout/sessionTabReveal';
import { isRightToLeft } from '@/lib/i18n';

type HiddenTabs = { start: readonly string[]; end: readonly string[] };

const NO_HIDDEN_TABS: HiddenTabs = { start: [], end: [] };

const hiddenTabs = (strip: HTMLElement, tabIds: readonly string[]): HiddenTabs => {
  const waiting = [...strip.querySelectorAll<HTMLElement>('[data-session-tab]')].flatMap((tab) => {
    const id = tab.dataset.sessionTab;
    return id && tabIds.includes(id) ? [{ id, rect: tab.getBoundingClientRect() }] : [];
  });
  const { left, right } = waitingTabsPerSide(strip.getBoundingClientRect(), waiting);
  return isRightToLeft(strip) ? { start: right, end: left } : { start: left, end: right };
};

export function useHiddenWaitingTabs({ stripRef, tabIds, currentSessionId }: {
  stripRef: React.RefObject<HTMLElement | null>;
  tabIds: readonly string[];
  currentSessionId: string | null;
}): HiddenTabs & { update: () => void } {
  const waitingIds = useWaitingTabIds(tabIds);
  const [hidden, setHidden] = React.useState(NO_HIDDEN_TABS);

  const update = React.useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const countedIds = waitingIds.filter((id) => id !== currentSessionId);
    const next = countedIds.length > 0 ? hiddenTabs(strip, countedIds) : NO_HIDDEN_TABS;
    setHidden((prev) => (prev.start.join() === next.start.join() && prev.end.join() === next.end.join() ? prev : next));
  }, [currentSessionId, stripRef, waitingIds]);

  React.useEffect(() => {
    update();
    const strip = stripRef.current;
    if (!strip || !globalThis.ResizeObserver) return;
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [stripRef, tabIds, update]);

  return { ...hidden, update };
}
