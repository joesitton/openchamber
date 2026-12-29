import { onEachFrame } from '@/lib/timing/onEachFrame';

export const prefersStillness = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
export const lerp = (from: number, to: number, amount: number): number => from + (to - from) * amount;
export const ramp = (value: number, from: number, to: number): number => {
  const amount = clamp((value - from) / (to - from), 0, 1);
  return amount * amount * (3 - 2 * amount);
};

type MotionLoop = { run: () => void; stop: () => void };

export const createMotionLoop = (advance: (seconds: number) => void, isCalm: () => boolean): MotionLoop => {
  let cancel: (() => void) | null = null;
  let last = 0;
  return {
    run: () => {
      if (cancel) return;
      last = performance.now();
      cancel = onEachFrame(() => {
        const now = performance.now();
        advance(Math.min(0.034, (now - last) / 1000));
        last = now;
        if (!isCalm()) return true;
        cancel = null;
        return false;
      });
    },
    stop: () => {
      cancel?.();
      cancel = null;
    },
  };
};

export type Carried = { height: number; speed: number; tilt: number; swing: number; hovered: boolean; watching: boolean; elapsed: number };
export type HoverSpring = { lift: (on: boolean) => void; watch: (on: boolean) => void; carry: () => Carried; stop: () => void };

const GROUNDED: Carried = { height: 0, speed: 0, tilt: 0, swing: 0, hovered: false, watching: false, elapsed: 0 };

export const createHoverSpring = (pose: HTMLElement, carried: Carried = GROUNDED): HoverSpring => {
  const lifted = [...pose.querySelectorAll<SVGElement>('.lift')];
  const toes = [...pose.querySelectorAll<SVGElement>('.lift .foot')];
  let { height, speed, tilt, swing, hovered, watching, elapsed } = carried;

  const goalNow = () => {
    const drift = hovered && !watching;
    const ease = drift ? Math.min(1, elapsed / 1.2) : 0;
    const goal = watching ? 5.5 : hovered ? 7 + 1.2 * ease * Math.sin(elapsed * 2.1) : 0;
    return { drift, ease, goal };
  };
  const advance = (seconds: number) => {
    elapsed += seconds;
    const { drift, ease, goal } = goalNow();
    const stiffness = watching ? 90 : hovered ? 150 : 300;
    const damping = watching ? 19 : hovered ? 16 : 21;
    for (let step = 0; step < 4; step += 1) {
      speed += ((goal - height) * stiffness - speed * damping) * seconds / 4;
      height += speed * seconds / 4;
    }
    tilt += ((drift ? 2.4 * ease * Math.sin(elapsed * 1.5) : 0) - tilt) * (1 - Math.exp(-seconds * 9));
    swing += (-tilt * 3 - swing) * (1 - Math.exp(-seconds * 5));
    const up = Math.max(0, height);
    const stretch = 1 + (up > 0 ? Math.min(0.05, Math.abs(speed) * 0.0009) : 0) + Math.min(0, height) * 0.05;
    for (const part of lifted) part.style.transform = `translateY(${(-up * 40 / 36).toFixed(2)}px) rotate(${tilt.toFixed(2)}deg) scale(${(1 / stretch).toFixed(4)},${stretch.toFixed(4)})`;
    toes.forEach((toe, index) => {
      const outward = index % 2 ? -1 : 1;
      toe.setAttribute('transform', `translate(0 ${(Math.min(up, 8) * 0.17).toFixed(2)}) rotate(${(swing + outward * up * 0.9).toFixed(2)} ${index % 2 ? 25.75 : 14.25} 34)`);
    });
  };
  const loop = createMotionLoop(advance, () => {
    const { drift, goal } = goalNow();
    return !drift && Math.abs(goal - height) < 0.02 && Math.abs(speed) < 0.5 && Math.abs(tilt) < 0.03;
  });
  const run = () => {
    if (!prefersStillness()) loop.run();
  };
  if (carried !== GROUNDED) {
    pose.classList.toggle('up', hovered);
    pose.classList.toggle('watching', watching);
    advance(0);
    run();
  }
  return {
    carry: () => ({ height, speed, tilt, swing, hovered, watching, elapsed }),
    lift: (on) => {
      if (on === hovered) return;
      hovered = on;
      if (on) elapsed = 0;
      pose.classList.toggle('up', on);
      run();
    },
    watch: (on) => {
      if (on === watching) return;
      watching = on;
      if (!on) elapsed = 0;
      pose.classList.toggle('watching', on);
      run();
    },
    stop: loop.stop,
  };
};
