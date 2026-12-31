const OPEN = { duration: 230, easing: 'cubic-bezier(.25,.8,.3,1)' };
const CLOSE = { duration: 170, easing: 'cubic-bezier(.4,0,.2,1)' };
const TEXT_SHIFT = 25;

const isStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const currentOf = (timeline: HTMLElement) => timeline.querySelector<HTMLElement>('[data-plan-item="current"]');

export const centerSessionPlan = (timeline: HTMLElement, behavior: 'instant' | 'smooth'): void => {
  const current = currentOf(timeline);
  if (!current) return;
  timeline.scrollTo({
    top: current.offsetTop + (current.offsetHeight - timeline.clientHeight) / 2,
    behavior: isStill() ? 'instant' : behavior,
  });
};

export const unfoldSessionPlan = (body: HTMLElement, opens: boolean): Animation[] => {
  const timeline = body.querySelector<HTMLElement>('.session-card-timeline');
  const task = body.querySelector<HTMLElement>('.session-card-task');
  const current = timeline ? currentOf(timeline) : null;
  if (!timeline || !task || !current || !('animate' in body) || isStill()) return [];
  const box = timeline.getBoundingClientRect();
  const line = task.getBoundingClientRect();
  const rowHeight = current.getBoundingClientRect().height;
  const start = line.top + line.height / 2 - rowHeight / 2 - box.top;
  const options: KeyframeAnimationOptions = { ...(opens ? OPEN : CLOSE), direction: opens ? 'normal' : 'reverse', fill: 'both' };
  const shift = getComputedStyle(timeline).direction === 'rtl' ? TEXT_SHIFT : -TEXT_SHIFT;
  const moves: Animation[] = [];
  let isBelow = false;
  for (const item of timeline.querySelectorAll<HTMLElement>('[data-plan-item]')) {
    const rect = item.getBoundingClientRect();
    const isCurrent = item === current;
    if (!isCurrent && (rect.bottom <= box.top || rect.top >= box.bottom)) continue;
    const from = isCurrent || !isBelow ? start : start + rowHeight;
    const hidden = isCurrent ? 0 : rect.height;
    moves.push(item.animate([
      { transform: `translateY(${from - (rect.top - box.top)}px)`, clipPath: `inset(0 0 ${hidden}px 0)` },
      { transform: 'none', clipPath: `inset(0 0 ${-rect.height / 2}px 0)` },
    ], options));
    if (!isCurrent) continue;
    isBelow = true;
    const text = item.querySelector('[data-plan-text]');
    if (text) moves.push(text.animate([{ transform: `translateX(${shift}px)` }, { transform: 'none' }], options));
    const mark = item.querySelector('.todo-mark');
    if (mark) moves.push(mark.animate([{ opacity: 0 }, { opacity: 1 }], options));
  }
  return moves;
};
