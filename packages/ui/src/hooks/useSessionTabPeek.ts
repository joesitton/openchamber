import React from 'react';
import { PreviewCard } from '@base-ui/react/preview-card';
import { useUIStore } from '@/stores/useUIStore';

type PeekPayload = { sessionId: string; shortcut: string | undefined };

export type SessionTabPeekControl = {
  handle: PreviewCard.Handle<PeekPayload>;
  popupRef: React.RefObject<HTMLDivElement | null>;
  dismissedRef: React.RefObject<boolean>;
  pointedTabRef: React.RefObject<Element | null>;
  isHeld: () => boolean;
  noteReveal: (scroller: Element) => void;
  wasMovedByReveal: (tab: Element) => boolean;
  stripProps: Pick<React.HTMLAttributes<HTMLElement>, 'onPointerEnter' | 'onPointerLeave'>;
};

const TEXT_ENTRY = 'textarea, input:not([type=radio], [type=checkbox]), [contenteditable=true]';

export const isTypingIn = (popup: HTMLElement | null): boolean => (
  popup !== null && document.activeElement !== null && popup.contains(document.activeElement) && document.activeElement.matches(TEXT_ENTRY)
);

export const closeOnceTypingEnds = (popup: HTMLElement, isHeld: () => boolean, close: () => void): void => {
  const stop = () => document.removeEventListener('pointermove', check, true);
  const check = () => {
    if (!popup.isConnected || isHeld()) return stop();
    if (isTypingIn(popup)) return;
    stop();
    close();
  };
  document.addEventListener('pointermove', check, true);
};

const createPeekControl = (handle: PreviewCard.Handle<PeekPayload>): SessionTabPeekControl => {
  const popupRef: SessionTabPeekControl['popupRef'] = { current: null };
  let isPointerInStrip = false;
  let revealed: { scroller: Element; left: number; top: number } | null = null;
  return {
    handle,
    popupRef,
    dismissedRef: { current: false },
    pointedTabRef: { current: null },
    isHeld: () => isPointerInStrip || popupRef.current?.matches(':hover') === true,
    noteReveal: (scroller) => { revealed = { scroller, left: scroller.scrollLeft, top: scroller.scrollTop }; },
    wasMovedByReveal: (tab) => {
      if (!revealed || revealed.scroller.scrollLeft !== revealed.left || revealed.scroller.scrollTop !== revealed.top) return false;
      const view = revealed.scroller.getBoundingClientRect();
      const box = tab.getBoundingClientRect();
      const x = (box.left + box.right) / 2;
      const y = (box.top + box.bottom) / 2;
      return x > view.left && x < view.right && y > view.top && y < view.bottom;
    },
    stripProps: {
      onPointerEnter: () => { isPointerInStrip = true; },
      onPointerLeave: ({ currentTarget, clientX, clientY, relatedTarget }) => {
        isPointerInStrip = false;
        currentTarget.querySelector('.session-tab[data-popup-open]')?.dispatchEvent(new MouseEvent('mouseleave', { clientX, clientY, relatedTarget }));
      },
    },
  };
};

export function useSessionTabPeek(): SessionTabPeekControl | null {
  const isEnabled = useUIStore((state) => state.sessionTabPeekEnabled);
  const [control] = React.useState(() => createPeekControl(PreviewCard.createHandle<PeekPayload>()));
  return isEnabled ? control : null;
}
