import { onEachFrame } from '@/lib/timing/onEachFrame';

const STEP_MS = 1000 / 60;
const LONGEST_STEP_MS = 100;

type Member = { host: HTMLElement; loops: Set<Animation>; changed: boolean };

const members = new Set<Member>();
let cancel: (() => void) | null = null;
let last = 0;
let due = 0;

const isLoop = (animation: Animation): boolean => animation.effect?.getComputedTiming().iterations === Infinity;

const advance = (member: Member, root: ShadowRoot, elapsed: number): void => {
  if (member.changed) {
    member.changed = false;
    member.loops = new Set(root.getAnimations().filter(isLoop));
  }
  if (member.host.hasAttribute('data-paused')) return;
  for (const loop of member.loops) {
    if (loop.playState === 'idle') {
      member.loops.delete(loop);
      continue;
    }
    if (loop.playState === 'running') loop.pause();
    loop.currentTime = Number(loop.currentTime ?? 0) + elapsed;
  }
};

const tick = (): boolean => {
  const now = performance.now();
  if (now < due - 1) return true;
  const elapsed = Math.min(LONGEST_STEP_MS, now - last);
  last = now;
  due = Math.max(due + STEP_MS, now);
  for (const member of members) if (member.host.shadowRoot) advance(member, member.host.shadowRoot, elapsed);
  return true;
};

export const joinLoopClock = (host: HTMLElement, root: ShadowRoot): (() => void) => {
  const member: Member = { host, loops: new Set(), changed: true };
  const noteStart = () => {
    member.changed = true;
  };
  root.addEventListener('animationstart', noteStart);
  members.add(member);
  if (!cancel) {
    last = performance.now();
    due = last;
    cancel = onEachFrame(tick);
  }
  return () => {
    root.removeEventListener('animationstart', noteStart);
    members.delete(member);
    if (members.size > 0) return;
    cancel?.();
    cancel = null;
  };
};
