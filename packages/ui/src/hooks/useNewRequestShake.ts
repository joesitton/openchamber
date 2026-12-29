import React from 'react';
import { tabRequestIds } from '@/components/layout/sessionTabRequests';
import { prefersReducedMotion } from '@/lib/layoutAnimation';
import { hasHostBlockingSnapshot, useGlobalBlockingRequestsStore } from '@/sync/global-blocking-requests';

const SHAKE: Keyframe[] = [0, -3, 3, -2, 1, 0].map((x) => ({ transform: `translateX(${x}px)` }));
const SHAKE_MS = 400;

export function useNewRequestShake(stripRef: React.RefObject<HTMLElement | null>, currentSessionId: string | null): void {
  React.useEffect(() => useGlobalBlockingRequestsStore.subscribe(({ bySession }, previous) => {
    if (bySession === previous.bySession || bySession.size === 0 || !hasHostBlockingSnapshot() || prefersReducedMotion()) return;
    for (const slot of stripRef.current?.querySelectorAll<HTMLElement>('[data-session-tab]') ?? []) {
      const tabId = slot.dataset.sessionTab;
      if (!tabId || tabId === currentSessionId) continue;
      const known = tabRequestIds(previous.bySession, tabId);
      if (tabRequestIds(bySession, tabId).some((id) => !known.includes(id))) {
        slot.querySelector('[role=tab]')?.animate(SHAKE, { duration: SHAKE_MS, easing: 'ease-in-out' });
      }
    }
  }), [stripRef, currentSessionId]);
}
