import React from 'react';

import { makeThrowable, type KeptSpot, type Throwable } from '@/components/chat/buddies/throwable';
import { useLatestRef } from './useLatestRef';

type Options = { kept: KeptSpot; summoned: boolean; onLift?: () => void };

export const useThrowable = ({ kept, summoned, onLift }: Options) => {
  const slotRef = React.useRef<HTMLDivElement>(null);
  const [throwable, setThrowable] = React.useState<Throwable | null>(null);
  const [aloft, setAloft] = React.useState(false);
  const latestOnLift = useLatestRef(onLift);

  React.useLayoutEffect(() => {
    if (!slotRef.current) return;
    const made = makeThrowable(slotRef.current, { kept, onAloft: setAloft, onLift: () => latestOnLift.current?.() });
    setThrowable(made);
    return () => made.destroy();
  }, [kept, latestOnLift]);
  React.useLayoutEffect(() => throwable?.summon(summoned), [summoned, throwable]);

  return { slotRef, aloft };
};
