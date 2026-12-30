import React from 'react';
import { CHAT_INPUT_EDITOR_SELECTOR } from '@/components/chat/composer/editor/dom';

export function useFocusComposerOnMount(containerRef: React.RefObject<HTMLElement | null>, settled: () => Promise<void>): void {
  React.useEffect(() => {
    let isMounted = true;
    void settled().then(() => {
      if (isMounted) containerRef.current?.querySelector<HTMLElement>(CHAT_INPUT_EDITOR_SELECTOR)?.focus({ preventScroll: true });
    });
    return () => { isMounted = false; };
  }, [containerRef, settled]);
}
