import React from 'react';
import { afterDelay } from '@/lib/timing/afterDelay';
import { useLatestRef } from './useLatestRef';

export type RepeatOptions = { active: boolean; key: string; delayMs: number; schedule?: typeof afterDelay };

export function useRepeatWhile(
  { active, key, delayMs, schedule = afterDelay }: RepeatOptions,
  run: (isCurrent: () => boolean) => Promise<void>,
): void {
  const latestRun = useLatestRef(run);
  React.useEffect(() => {
    if (!active) return;
    let stopped = false;
    let cancel = () => {};
    const queue = () => {
      cancel = schedule(delayMs, () => {
        void latestRun.current(() => !stopped).finally(() => { if (!stopped) queue(); });
      });
    };
    queue();
    return () => { stopped = true; cancel(); };
  }, [active, delayMs, key, latestRun, schedule]);
}
