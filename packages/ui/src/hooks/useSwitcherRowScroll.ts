import React from 'react';

const FADE = 24;

export const useSwitcherRowScroll = (picked: string | null | undefined) => {
  const rowRef = React.useRef<HTMLDivElement>(null);

  const fade = React.useCallback((): void => {
    const row = rowRef.current;
    if (!row) return;
    const before = Math.abs(row.scrollLeft);
    const after = row.scrollWidth - row.clientWidth - before;
    row.style.setProperty('--fade-start', before > 1 ? `${FADE}px` : '0px');
    row.style.setProperty('--fade-end', after > 1 ? `${FADE}px` : '0px');
  }, []);

  React.useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;
    const button = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    const reveal = (): void => {
      if (button && row.clientWidth > 0) {
        const view = row.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        if (box.left < view.left + FADE) row.scrollLeft += box.left - view.left - FADE;
        else if (box.right > view.right - FADE) row.scrollLeft += box.right - view.right + FADE;
      }
      fade();
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    if (button) observer.observe(button);
    return () => observer.disconnect();
  }, [fade, picked]);

  return { rowRef, onScroll: fade };
};
