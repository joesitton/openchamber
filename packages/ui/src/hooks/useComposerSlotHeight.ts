import React from 'react';

export function useComposerSlotHeight(containerRef: React.RefObject<HTMLElement | null>, variable: `--${string}`): void {
  React.useLayoutEffect(() => {
    const container = containerRef.current;
    const slot = container?.querySelector<HTMLElement>('[data-composer-slot]');
    if (!container || !slot) return;
    const measure = () => container.style.setProperty(variable, `${slot.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    return () => observer.disconnect();
  }, [containerRef, variable]);
}
