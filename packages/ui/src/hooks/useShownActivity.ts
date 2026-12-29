import React from 'react';

import { planActivity, type BuddyActivity, type LatestCall, type ShownActivity } from '@/components/chat/buddies/buddyState';
import { afterDelay } from '@/lib/timing/afterDelay';

export const useShownActivity = (call: LatestCall | null): BuddyActivity => {
  const [shown, setShown] = React.useState<ShownActivity>(() => ({
    activity: call?.running ? call.activity : 'think', since: Date.now(), callId: call?.id ?? null,
  }));
  const id = call?.id ?? null;
  const activity = call?.activity ?? 'think';
  const running = call?.running ?? false;

  React.useEffect(() => {
    const plan = planActivity(shown, id === null ? null : { id, activity, running }, Date.now());
    if (!plan) return;
    return afterDelay(plan.wait, () => setShown({ activity: plan.activity, since: Date.now(), callId: id ?? shown.callId }));
  }, [activity, id, running, shown]);

  return shown.activity;
};
