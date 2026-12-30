import React from 'react';
import { onEachFrame } from '@/lib/timing/onEachFrame';

const LINE_PX = 40;
const SWIPE_GAP_MS = 150;
const GLIDE_MS = 65;
const LONGEST_FRAME_MS = 50;

export function useSidewaysWheel(): React.RefCallback<HTMLElement> {
  return React.useCallback((row: HTMLElement | null) => {
    if (!row) return;
    let goal: number | null = null;
    let at = 0;
    let drawn = 0;
    let stopGlide: (() => void) | null = null;
    let isSideways = false;
    let turned = -Infinity;
    const halt = () => {
      goal = null;
      stopGlide?.();
      stopGlide = null;
    };
    const glide = (): boolean => {
      if (goal === null) return false;
      const time = performance.now();
      at += (goal - at) * (1 - Math.exp(-Math.min(LONGEST_FRAME_MS, Math.max(0, time - drawn)) / GLIDE_MS));
      drawn = time;
      const isThere = Math.abs(goal - at) < 0.5;
      if (isThere) {
        at = goal;
        goal = null;
        stopGlide = null;
      }
      row.scrollLeft = at;
      return !isThere;
    };
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || row.scrollWidth <= row.clientWidth) return;
      if (event.timeStamp - turned > SWIPE_GAP_MS) isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      turned = event.timeStamp;
      if (isSideways) {
        halt();
        return;
      }
      event.preventDefault();
      const rtl = getComputedStyle(row).direction === 'rtl';
      const step = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : LINE_PX) * (rtl ? -1 : 1);
      if (step === 0) return;
      const end = row.scrollWidth - row.clientWidth;
      const isStarting = goal === null;
      if (isStarting) {
        at = row.scrollLeft;
        drawn = performance.now();
      }
      goal = Math.min(rtl ? 0 : end, Math.max(rtl ? -end : 0, (goal ?? at) + step));
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        row.scrollLeft = goal;
        goal = null;
      } else if (isStarting) {
        stopGlide = onEachFrame(glide);
      }
    };
    row.addEventListener('wheel', onWheel, { passive: false });
    row.addEventListener('pointerdown', halt, { passive: true });
    return () => {
      halt();
      row.removeEventListener('wheel', onWheel);
      row.removeEventListener('pointerdown', halt);
    };
  }, []);
}
