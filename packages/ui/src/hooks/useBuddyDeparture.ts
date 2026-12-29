import React from 'react';

import { afterDelay } from '@/lib/timing/afterDelay';

const DROP_MS = 500;

export const useBuddyDeparture = (stayMs: number | null, onGone: () => void): boolean => {
  const [leaving, setLeaving] = React.useState(false);
  if (stayMs === null && leaving) setLeaving(false);

  React.useEffect(() => {
    if (stayMs === null) return;
    if (leaving) return afterDelay(DROP_MS, onGone);
    return afterDelay(stayMs, () => setLeaving(true));
  }, [leaving, onGone, stayMs]);

  return leaving && stayMs !== null;
};
