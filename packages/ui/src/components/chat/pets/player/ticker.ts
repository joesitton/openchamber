import { onEachFrame } from '@/lib/timing/onEachFrame';

const LONGEST_STEP_S = 0.1;

type Member = (seconds: number) => boolean;

const members = new Set<Member>();
let cancel: (() => void) | null = null;
let last = 0;

const tick = (): boolean => {
  const now = performance.now();
  const seconds = Math.min(LONGEST_STEP_S, (now - last) / 1000);
  last = now;
  for (const member of members) if (!member(seconds)) members.delete(member);
  if (members.size > 0) return true;
  cancel = null;
  return false;
};

export const joinTicker = (member: Member): void => {
  members.add(member);
  if (cancel) return;
  last = performance.now();
  cancel = onEachFrame(tick);
};

export const leaveTicker = (member: Member): void => {
  members.delete(member);
  if (members.size > 0) return;
  cancel?.();
  cancel = null;
};
