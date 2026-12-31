const OPEN = { duration: 230, easing: 'cubic-bezier(.25,.8,.3,1)' };
const CLOSE = { duration: 170, easing: 'cubic-bezier(.4,0,.2,1)' };
const TEXT_SHIFT = 20;

const partsOf = (body: HTMLElement) => {
  const timeline = body.querySelector<HTMLElement>('.session-card-timeline');
  const current = timeline?.querySelector<HTMLElement>('[data-plan-item="current"]');
  const row = current?.firstElementChild;
  const task = body.querySelector<HTMLElement>('.session-card-task');
  return timeline && current && row && task ? { timeline, current, row, task } : null;
};

export const centerSessionPlan = (body: HTMLElement): void => {
  const parts = partsOf(body);
  if (!parts) return;
  const { timeline, current } = parts;
  const box = timeline.getBoundingClientRect();
  const item = current.getBoundingClientRect();
  timeline.scrollTop += item.top + item.height / 2 - box.top - box.height / 2;
};

export const unfoldSessionPlan = (body: HTMLElement, opens: boolean): Animation[] => {
  const parts = partsOf(body);
  if (!parts || !('animate' in body) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  const { timeline, current, row, task } = parts;
  const box = timeline.getBoundingClientRect();
  const line = task.getBoundingClientRect();
  const rowHeight = row.getBoundingClientRect().height;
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
    const hidden = isCurrent ? rect.height - rowHeight : rect.height;
    moves.push(item.animate([
      { transform: `translateY(${from - (rect.top - box.top)}px)`, clipPath: `inset(0 0 ${hidden}px 0)` },
      { transform: 'none', clipPath: 'inset(0 0 0 0)' },
    ], options));
    if (!isCurrent) continue;
    isBelow = true;
    const text = row.querySelector('[data-plan-text]');
    if (text) moves.push(text.animate([{ transform: `translateX(${shift}px)` }, { transform: 'none' }], options));
    for (const rail of item.querySelectorAll('.session-card-rail')) moves.push(rail.animate([{ opacity: 0 }, { opacity: 1 }], options));
  }
  return moves;
};
