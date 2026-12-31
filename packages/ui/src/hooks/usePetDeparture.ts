import React from 'react';

import { afterDelay } from '@/lib/timing/afterDelay';

const DROP_MS = 500;

export const usePetDeparture = (stayMs: number | null, onGone: () => void, dropMs = DROP_MS): boolean => {
  const [leaving, setLeaving] = React.useState(false);
  if (stayMs === null && leaving) setLeaving(false);

  React.useEffect(() => {
    if (stayMs === null) return;
    if (leaving) return afterDelay(dropMs, onGone);
    return afterDelay(stayMs, () => setLeaving(true));
  }, [dropMs, leaving, onGone, stayMs]);

  return leaving && stayMs !== null;
};
