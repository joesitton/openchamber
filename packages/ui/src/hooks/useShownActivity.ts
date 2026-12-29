import React from 'react';

import { planActivity, type BuddyActivity, type LatestCall, type ShownActivity } from '@/components/chat/buddies/buddyState';
import { afterDelay } from '@/lib/timing/afterDelay';

const startFrom = (call: LatestCall | null): ShownActivity => ({
  activity: call?.running ? call.activity : 'think', since: Date.now(), callId: call?.id ?? null,
});

export const useShownActivity = (agentId: string, call: LatestCall | null): BuddyActivity => {
  const [shown, setShown] = React.useState<ShownActivity>(() => startFrom(call));
  const [shownAgent, setShownAgent] = React.useState(agentId);
  if (agentId !== shownAgent) {
    setShownAgent(agentId);
    setShown(startFrom(call));
  }
  const id = call?.id ?? null;
  const activity = call?.activity ?? 'think';
  const running = call?.running ?? false;
  const handedOver = call?.handedOver ?? false;

  React.useEffect(() => {
    const plan = planActivity(shown, id === null ? null : { id, activity, running, handedOver }, Date.now());
    if (!plan) return;
    return afterDelay(plan.wait, () => setShown({ activity: plan.activity, since: Date.now(), callId: id ?? shown.callId }));
  }, [activity, handedOver, id, running, shown]);

  return shown.activity;
};
