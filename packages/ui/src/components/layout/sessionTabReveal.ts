
export const SESSION_TAB_EDGE_FADE_PX = 24;
export const SESSION_TAB_EDGE_ALERT_PX = 58;

type HorizontalRect = { left: number; right: number };

export const sessionTabRevealDelta = (
  viewport: HorizontalRect,
  tab: HorizontalRect,
  preferredInset: number = SESSION_TAB_EDGE_FADE_PX,
): number => {
  const spare = viewport.right - viewport.left - (tab.right - tab.left);
  const inset = spare > 0 ? Math.min(preferredInset, spare / 2) : preferredInset;
  const pastEnd = tab.right - (viewport.right - inset);
  if (pastEnd > 0) {
    return pastEnd;
  }
  const beforeStart = tab.left - (viewport.left + inset);
  return beforeStart < 0 ? beforeStart : 0;
};

export const waitingTabsPerSide = (viewport: HorizontalRect, tabs: readonly { id: string; rect: HorizontalRect }[]) => {
  const centers = tabs.map(({ id, rect }) => ({ id, center: (rect.left + rect.right) / 2 }));
  const leftEdge = viewport.left + (centers.some(({ center }) => center < viewport.left) ? SESSION_TAB_EDGE_ALERT_PX : 0);
  const rightEdge = viewport.right - (centers.some(({ center }) => center > viewport.right) ? SESSION_TAB_EDGE_ALERT_PX : 0);
  return {
    left: centers.flatMap(({ id, center }) => (center < leftEdge ? [id] : [])),
    right: centers.flatMap(({ id, center }) => (center > rightEdge ? [id] : [])),
  };
};
