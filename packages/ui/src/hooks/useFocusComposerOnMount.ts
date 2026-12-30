import React from 'react';
import { CHAT_INPUT_EDITOR_SELECTOR } from '@/components/chat/composer/editor/dom';
import { onNextFrame } from '@/lib/timing/onNextFrame';

export function useFocusComposerOnMount(containerRef: React.RefObject<HTMLElement | null>): void {
  React.useEffect(() => onNextFrame(() => {
    containerRef.current?.querySelector<HTMLElement>(CHAT_INPUT_EDITOR_SELECTOR)?.focus({ preventScroll: true });
  }), [containerRef]);
}
