import React from 'react';
import { registerCloseTabTarget } from '@/lib/closeTabTarget';
import { useUIStore } from '@/stores/useUIStore';

type HomeDismissal = {
  close: (after?: () => void) => void;
  returnsFocus: () => boolean;
  runAfterClose: () => void;
};

export function useHomeDismissal(open: boolean, popupRef: React.RefObject<HTMLElement | null>): HomeDismissal {
  const afterCloseRef = React.useRef<(() => void) | null>(null);
  const goesElsewhereRef = React.useRef(false);

  const close = React.useCallback((after?: () => void) => {
    afterCloseRef.current = after ?? null;
    goesElsewhereRef.current = after !== undefined;
    useUIStore.getState().setHomeOpen(false);
  }, []);
  const returnsFocus = React.useCallback(() => !goesElsewhereRef.current, []);
  const runAfterClose = React.useCallback(() => {
    const after = afterCloseRef.current;
    afterCloseRef.current = null;
    after?.();
  }, []);

  React.useLayoutEffect(() => {
    if (!open) return;
    afterCloseRef.current = null;
    goesElsewhereRef.current = false;
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    return registerCloseTabTarget(() => close(), popupRef, 1);
  }, [close, open, popupRef]);

  return { close, returnsFocus, runAfterClose };
}
