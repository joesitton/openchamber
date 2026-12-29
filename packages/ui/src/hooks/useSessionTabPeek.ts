import React from 'react';
import { PreviewCard } from '@base-ui/react/preview-card';
import { useUIStore } from '@/stores/useUIStore';

type PeekPayload = { sessionId: string; shortcut: string | undefined };

export type SessionTabPeekControl = {
  handle: PreviewCard.Handle<PeekPayload>;
  popupRef: React.RefObject<HTMLDivElement | null>;
  dismissedRef: React.RefObject<boolean>;
  pointedTabRef: React.RefObject<Element | null>;
  cancelControlRestRef: React.RefObject<(() => void) | null>;
};

const TEXT_ENTRY = 'textarea, input:not([type=radio], [type=checkbox]), [contenteditable=true]';

export const isTypingIn = (popup: HTMLElement | null): boolean => (
  popup !== null && document.activeElement !== null && popup.contains(document.activeElement) && document.activeElement.matches(TEXT_ENTRY)
);

export const closeOnceTypingEnds = (popup: HTMLElement, tab: Element | null, close: () => void): void => {
  const stop = () => document.removeEventListener('pointermove', check, true);
  const check = (event: PointerEvent) => {
    const isBack = event.target instanceof Node && (popup.contains(event.target) || tab?.contains(event.target));
    if (!popup.isConnected || isBack) return stop();
    if (isTypingIn(popup)) return;
    stop();
    close();
  };
  document.addEventListener('pointermove', check, true);
};

export function useSessionTabPeek(): SessionTabPeekControl | null {
  const isEnabled = useUIStore((state) => state.sessionTabPeekEnabled);
  const [handle] = React.useState(() => PreviewCard.createHandle<PeekPayload>());
  const popupRef = React.useRef<HTMLDivElement | null>(null);
  const dismissedRef = React.useRef(false);
  const pointedTabRef = React.useRef<Element | null>(null);
  const cancelControlRestRef = React.useRef<(() => void) | null>(null);
  return React.useMemo(() => (isEnabled ? { handle, popupRef, dismissedRef, pointedTabRef, cancelControlRestRef } : null), [handle, isEnabled]);
}
