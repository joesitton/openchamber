import React from 'react';

const LINE_PX = 40;
const SMALLEST_MOUSE_NOTCH_PX = 40;

export function useSidewaysWheel(ownScroller: string): React.RefCallback<HTMLElement> {
  return React.useCallback((row: HTMLElement | null) => {
    if (!row) return;
    let goal: number | null = null;
    const settle = () => { goal = null; };
    const onWheel = (event: WheelEvent) => {
      if (event.deltaX !== 0 || event.shiftKey || event.ctrlKey || row.scrollWidth <= row.clientWidth) return;
      if (event.target instanceof Element && event.target.closest(ownScroller)) return;
      event.preventDefault();
      const rtl = getComputedStyle(row).direction === 'rtl';
      const step = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : LINE_PX) * (rtl ? -1 : 1);
      if (Math.abs(step) < SMALLEST_MOUSE_NOTCH_PX) {
        goal = null;
        row.scrollLeft += step;
        return;
      }
      const end = row.scrollWidth - row.clientWidth;
      goal = Math.min(rtl ? 0 : end, Math.max(rtl ? -end : 0, (goal ?? row.scrollLeft) + step));
      row.scrollTo({ left: goal, behavior: 'smooth' });
    };
    row.addEventListener('wheel', onWheel, { passive: false });
    row.addEventListener('scrollend', settle);
    return () => {
      row.removeEventListener('wheel', onWheel);
      row.removeEventListener('scrollend', settle);
    };
  }, [ownScroller]);
}
