import { onEachFrame } from '@/lib/timing/onEachFrame';

export const prefersStillness = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

type MotionLoop = { run: () => void; stop: () => void };

export const createMotionLoop = (advance: (seconds: number) => void, isCalm: () => boolean): MotionLoop => {
  let cancel: (() => void) | null = null;
  let last = 0;
  return {
    run: () => {
      if (cancel) return;
      last = performance.now();
      cancel = onEachFrame(() => {
        const now = performance.now();
        advance(Math.min(0.034, (now - last) / 1000));
        last = now;
        if (!isCalm()) return true;
        cancel = null;
        return false;
      });
    },
    stop: () => {
      cancel?.();
      cancel = null;
    },
  };
};
