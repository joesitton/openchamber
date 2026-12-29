import React from 'react';
import { findSessionSidebarMoves } from '@/components/session/sidebar/sessionSidebarMoves';
import type { SessionSidebarRow } from '@/components/session/sidebar/sessionSidebarRowModel';

const SLIDE: KeyframeAnimationOptions = { duration: 294, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
const FADE: KeyframeAnimationOptions = { duration: 160, easing: 'ease' };

type RowSlide = {
  movedKeys: ReadonlySet<string>;
  topByKey: ReadonlyMap<string, number>;
  reducedMotion: boolean;
};

type SlideStart = {
  previousRows: readonly SessionSidebarRow[];
  rows: readonly SessionSidebarRow[];
  previousMeasurements: readonly { start: number }[];
  scrollTop: number;
  reducedMotion: boolean;
};

const currentOffset = (element: HTMLElement): number => {
  const [, y] = getComputedStyle(element).translate.split(' ');
  return Number.parseFloat(y ?? '') || 0;
};

export const useSidebarRowSlide = (containerRef: React.RefObject<HTMLElement | null>, scrollElement: HTMLElement | null) => {
  const [slide, setSlide] = React.useState<RowSlide | null>(null);
  const running = React.useRef(new Map<HTMLElement, Animation>());

  const startSlide = React.useCallback(({ previousRows, rows, previousMeasurements, scrollTop, reducedMotion }: SlideStart): void => {
    const moves = findSessionSidebarMoves(previousRows, rows);
    if (!moves) return;
    const topByKey = new Map<string, number>();
    for (const [key, index] of moves.previousIndexByKey) {
      const start = previousMeasurements[index]?.start;
      if (start !== undefined) topByKey.set(key, start - scrollTop);
    }
    setSlide({ movedKeys: moves.movedKeys, topByKey, reducedMotion });
  }, []);

  React.useLayoutEffect(() => {
    const container = containerRef.current;
    if (!slide || !container || !scrollElement) return;
    const viewport = scrollElement.clientHeight;
    const { scrollTop } = scrollElement;
    for (const element of container.children) {
      if (!(element instanceof HTMLElement) || element.dataset.sidebarGhost === 'true') continue;
      const key = element.dataset.sidebarRowKey ?? '';
      const before = slide.topByKey.get(key);
      if (before === undefined) continue;
      const after = Number(element.dataset.sidebarVirtualStart) - scrollTop;
      const inView = (top: number): boolean => top > -element.offsetHeight && top < viewport;
      const moved = slide.movedKeys.has(key);
      const last = running.current.get(element);
      const distance = before - after + (last ? currentOffset(element) : 0);
      if (!inView(after) && !inView(before)) continue;
      if (slide.reducedMotion ? !moved : Math.abs(distance) < 0.5) continue;
      last?.cancel();
      const from = Math.min(Math.max(distance, -viewport), viewport);
      const animation = slide.reducedMotion
        ? element.animate([{ opacity: 0 }, { opacity: 1 }], FADE)
        : element.animate([{ translate: `0 ${from}px` }, { translate: '0 0' }], SLIDE);
      running.current.set(element, animation);
      if (moved && !slide.reducedMotion) element.dataset.sidebarLifted = 'true';
      const settle = (): void => {
        if (running.current.get(element) !== animation) return;
        running.current.delete(element);
        delete element.dataset.sidebarLifted;
      };
      animation.finished.then(settle, settle);
    }
  }, [containerRef, scrollElement, slide]);

  return startSlide;
};
