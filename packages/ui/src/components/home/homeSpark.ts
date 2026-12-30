import { onEachFrame } from '@/lib/timing/onEachFrame';

const FLIGHT_MS = 420;
const LANDING_MS = 280;
const ARC_PX = 40;
const WAIT_FOR_CARD_MS = 8000;
const EASE = 'cubic-bezier(.23,1,.32,1)';

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const along = (from: number, bend: number, to: number, p: number) => (1 - p) ** 2 * from + 2 * (1 - p) * p * bend + p ** 2 * to;

export function flyHomeSpark(from: DOMRect, findCard: () => HTMLElement | null): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dot = document.createElement('div');
  dot.className = 'home-spark';
  const x = from.left + from.width / 2;
  const y = from.top;
  const asked = performance.now();
  let start: number | null = null;
  let hidden: HTMLElement | null = null;
  let place = '';
  const show = () => {
    if (hidden) hidden.style.visibility = '';
    hidden = null;
  };
  onEachFrame(() => {
    const now = performance.now();
    const card = findCard();
    if (hidden !== card) show();
    if (start === null) {
      if (!card) return now - asked < WAIT_FOR_CARD_MS;
      start = now;
      card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      document.body.append(dot);
    }
    const t = Math.min(1, (now - start) / FLIGHT_MS);
    if (t === 1 || !card) {
      show();
      const fade = dot.animate({ transform: [`${place} scale(1)`, `${place} scale(9)`], opacity: [0.9, 0] }, { duration: LANDING_MS, easing: 'ease-out', fill: 'forwards' });
      const drop = () => dot.remove();
      fade.finished.then(drop, drop);
      card?.animate({ scale: [0.82, 1], opacity: [0, 1] }, { duration: LANDING_MS, easing: EASE });
      return false;
    }
    hidden = card;
    card.style.visibility = 'hidden';
    const to = card.getBoundingClientRect();
    const toX = to.left + to.width / 2;
    const toY = to.top + to.height / 2;
    const p = easeOut(t);
    place = `translate(${along(x, x + (toX - x) * 0.15, toX, p)}px,${along(y, Math.min(y, toY) - ARC_PX, toY, p)}px)`;
    dot.style.transform = place;
    dot.style.opacity = String(Math.min(1, t * 6));
    return true;
  });
}
