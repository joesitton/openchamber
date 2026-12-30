import { onEachFrame } from '@/lib/timing/onEachFrame';

const LEAVING_MS = 160;
const FLIGHT_MS = 720;
const LANDING_MS = 300;
const ARC_PX = 56;
const WAIT_FOR_CARD_MS = 8000;
const EASE = 'cubic-bezier(.23,1,.32,1)';

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const along = (from: number, bend: number, to: number, p: number) => (1 - p) ** 2 * from + 2 * (1 - p) * p * bend + p ** 2 * to;

export function flyHomeSpark(from: DOMRect, findCard: () => HTMLElement | null): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dot = document.createElement('div');
  dot.className = 'home-spark';
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const asked = performance.now();
  let start: number | null = null;
  let hidden: HTMLElement | null = null;
  let place = `translate(${x}px,${y}px)`;
  const show = () => {
    if (hidden) hidden.style.visibility = '';
    hidden = null;
  };
  const drop = () => dot.remove();
  dot.style.transform = place;
  document.body.append(dot);
  dot.animate({ transform: [`${place} scale(0)`, `${place} scale(1)`], opacity: [0, 1] }, { duration: LEAVING_MS, easing: EASE });
  onEachFrame(() => {
    const now = performance.now();
    const card = findCard();
    if (hidden !== card) show();
    if (card) {
      hidden = card;
      card.style.visibility = 'hidden';
    }
    if (start === null) {
      if (!card || now - asked < LEAVING_MS) {
        if (now - asked < WAIT_FOR_CARD_MS) return true;
        dot.animate({ opacity: [1, 0] }, { duration: LANDING_MS, fill: 'forwards' }).finished.then(drop, drop);
        return false;
      }
      start = now;
      card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    const t = Math.min(1, (now - start) / FLIGHT_MS);
    if (t === 1 || !card) {
      show();
      const fade = dot.animate({ transform: [`${place} scale(1)`, `${place} scale(9)`], opacity: [0.9, 0] }, { duration: LANDING_MS, easing: 'ease-out', fill: 'forwards' });
      fade.finished.then(drop, drop);
      card?.animate({ scale: [0.82, 1], opacity: [0, 1] }, { duration: LANDING_MS, easing: EASE });
      return false;
    }
    const to = card.getBoundingClientRect();
    const toX = to.left + to.width / 2;
    const toY = to.top + to.height / 2;
    const p = easeInOut(t);
    place = `translate(${along(x, x + (toX - x) * 0.15, toX, p)}px,${along(y, Math.min(y, toY) - ARC_PX, toY, p)}px)`;
    dot.style.transform = place;
    return true;
  });
}
