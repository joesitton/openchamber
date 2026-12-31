import { useGlobalSessionStatusStore } from './global-session-status';

export const WORK_MOTIONS = ['twinkle', 'sweep', 'comets', 'ripple', 'wave'] as const;
type WorkMotion = (typeof WORK_MOTIONS)[number];

const motions = new Map<string, WorkMotion>();

const follow = (activeSessionIds: ReadonlySet<string>): void => {
  for (const sessionId of motions.keys()) if (!activeSessionIds.has(sessionId)) motions.delete(sessionId);
  for (const sessionId of activeSessionIds) {
    if (!motions.has(sessionId)) motions.set(sessionId, WORK_MOTIONS[Math.floor(Math.random() * WORK_MOTIONS.length)]);
  }
};

follow(useGlobalSessionStatusStore.getState().activeSessionIds);
useGlobalSessionStatusStore.subscribe((state, previous) => {
  if (state.activeSessionIds !== previous.activeSessionIds) follow(state.activeSessionIds);
});

export const sessionWorkMotion = (activeSessionIds: ReadonlySet<string>, sessionId: string | null | undefined): WorkMotion => (
  (sessionId && activeSessionIds.has(sessionId) ? motions.get(sessionId) : undefined) ?? 'sweep'
);

export const useSessionWorkMotion = (sessionId: string | null | undefined): WorkMotion => (
  useGlobalSessionStatusStore((state) => sessionWorkMotion(state.activeSessionIds, sessionId))
);
