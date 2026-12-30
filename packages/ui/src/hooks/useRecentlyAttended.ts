import React from 'react';

import { isSurfaceAttended, onSurfaceAttentionChange } from '@/lib/surfaceAttention';
import { afterDelay } from '@/lib/timing/afterDelay';

export const useRecentlyAttended = (graceMs: number): boolean => {
  const [attended, setAttended] = React.useState(true);
  React.useEffect(() => {
    let cancel = () => {};
    const change = (now: boolean) => {
      cancel();
      if (now) setAttended(true);
      else cancel = afterDelay(graceMs, () => setAttended(false));
    };
    change(isSurfaceAttended());
    const unsubscribe = onSurfaceAttentionChange(change);
    return () => {
      cancel();
      unsubscribe();
    };
  }, [graceMs]);
  return attended;
};
