import React from 'react';

export function useHomeChatReturnFocus(openedId: string | null, popupRef: React.RefObject<HTMLElement | null>, itemSelector: string): void {
  const lastOpenedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    const last = lastOpenedRef.current;
    lastOpenedRef.current = openedId;
    if (openedId !== null || last === null) return;
    const items = [...(popupRef.current?.querySelectorAll<HTMLElement>(itemSelector) ?? [])].filter((item) => item.dataset.homeId === last);
    (items.find((item) => item.dataset.homeItem === 'card') ?? items[0] ?? popupRef.current)?.focus({ preventScroll: true });
  }, [itemSelector, openedId, popupRef]);
}
