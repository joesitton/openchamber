import React from 'react';
import { sessionTabsChatInsets } from '@/components/layout/sessionTabReveal';

export const useTabBarWithinChat = (enabled: boolean): React.RefObject<HTMLDivElement | null> => {
  const barRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const bar = barRef.current;
    const chat = document.querySelector('.oc-chat-frame');
    const area = chat?.closest('[data-chat-area]');
    const column = chat?.closest('[data-workspace-chat]');
    if (!enabled || !bar || !chat || !area || !column || !globalThis.ResizeObserver) return;
    const observer = new ResizeObserver(() => {
      const remPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const { left, right } = sessionTabsChatInsets(bar.getBoundingClientRect(), chat.getBoundingClientRect(), remPx);
      bar.style.paddingLeft = `${left}px`;
      bar.style.paddingRight = `${right}px`;
    });
    // external: https://drafts.csswg.org/resize-observer/#processing-model a resize caused by an observer is reported in the same frame only to deeper elements, else as a loop error, so the shallow column is observed besides the chat.
    for (const element of [bar, area, column, chat]) observer.observe(element, { box: 'border-box' });
    return () => observer.disconnect();
  }, [enabled]);
  return barRef;
};
