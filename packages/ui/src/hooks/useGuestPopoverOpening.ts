import React from 'react';

import { afterDelay } from '@/lib/timing/afterDelay';

const SLOW_MS = 150;
const UNANSWERED_MS = 1_000;
const FAILED_MS = 10_000;
const DRAW_MS = 80;
const DRAW_AFTER_RESIZE_MS = 32;

export const GuestPopoverVisibleContext = React.createContext<() => void>(() => {});

type GuestPopoverOpeningOptions = {
  enabled: boolean;
  frameFailed: boolean;
  renewFrame: () => void;
  onDrawn: () => void;
};

export type GuestPopoverPhase = 'unseen' | 'loading' | 'failed' | 'drawn';

export const useGuestPopoverOpening = ({ enabled, frameFailed, renewFrame, onDrawn }: GuestPopoverOpeningOptions) => {
  const onDrawnRef = React.useRef(onDrawn);
  onDrawnRef.current = onDrawn;
  const showBox = React.useContext(GuestPopoverVisibleContext);
  const [attempt, setAttempt] = React.useState(0);
  const [slow, setSlow] = React.useState(false);
  const [timedOut, setTimedOut] = React.useState(false);
  const [drawn, setDrawn] = React.useState(false);
  const answeredRef = React.useRef(false);
  const renewedRef = React.useRef(false);
  const cancelSlowRef = React.useRef(() => {});
  const cancelNextRef = React.useRef(() => {});
  const next = React.useCallback((ms: number, run: () => void) => {
    cancelNextRef.current();
    cancelNextRef.current = afterDelay(ms, run);
  }, []);
  const cancelDrawRef = React.useRef(() => {});
  React.useEffect(() => () => { cancelNextRef.current(); cancelDrawRef.current(); }, []);

  React.useEffect(() => {
    if (!enabled || drawn) return;
    cancelSlowRef.current = afterDelay(SLOW_MS, () => setSlow(true));
    const cancelFailed = afterDelay(FAILED_MS, () => setTimedOut(true));
    return () => { cancelSlowRef.current(); cancelFailed(); };
  }, [attempt, drawn, enabled]);

  const failed = frameFailed || timedOut;
  const phase: GuestPopoverPhase = drawn ? 'drawn' : failed ? 'failed' : slow ? 'loading' : 'unseen';
  React.useLayoutEffect(() => {
    if (enabled && phase !== 'unseen') showBox();
  }, [enabled, phase, showBox]);

  const draw = React.useCallback(() => {
    onDrawnRef.current();
    setDrawn(true);
  }, []);
  const answered = React.useCallback(() => {
    if (!enabled) return;
    answeredRef.current = true;
    cancelSlowRef.current();
    cancelNextRef.current();
    cancelDrawRef.current();
    cancelDrawRef.current = afterDelay(DRAW_MS, draw);
  }, [draw, enabled]);
  const resized = React.useCallback(() => {
    if (enabled && answeredRef.current) next(DRAW_AFTER_RESIZE_MS, draw);
  }, [draw, enabled, next]);
  const loaded = React.useCallback(() => {
    if (!enabled || answeredRef.current || renewedRef.current) return;
    next(UNANSWERED_MS, () => { renewedRef.current = true; renewFrame(); });
  }, [enabled, next, renewFrame]);
  const retry = React.useCallback(() => {
    cancelNextRef.current();
    cancelDrawRef.current();
    answeredRef.current = false;
    renewedRef.current = true;
    setTimedOut(false);
    setSlow(true);
    setAttempt((current) => current + 1);
    renewFrame();
  }, [renewFrame]);

  return { phase, answered, resized, loaded, retry };
};
