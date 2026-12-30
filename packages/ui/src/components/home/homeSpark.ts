import { onEachFrame } from '@/lib/timing/onEachFrame';

const FLIGHT_MS = 620;
const LANDING_MS = 260;
const WAIT_FOR_CARD_MS = 8000;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function flyHomeSpark(from: DOMRect, findCard: () => HTMLElement | null): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dot = document.createElement('div');
  dot.className = 'home-spark';
  const x = from.left + from.width / 2;
  const y = from.top;
  const asked = performance.now();
  let start: number | null = null;
  let hidden: HTMLElement | null = null;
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
      dot.remove();
      card?.animate({ scale: [0.95, 1], opacity: [0, 1] }, { duration: LANDING_MS, easing: 'cubic-bezier(.23,1,.32,1)' });
      return false;
    }
    hidden = card;
    card.style.visibility = 'hidden';
    const to = card.getBoundingClientRect();
    const p = easeInOut(t);
    dot.style.transform = `translate(${x + (to.left + to.width / 2 - x) * p}px,${y + (to.top + to.height / 2 - y) * p}px)`;
    dot.style.opacity = String(Math.min(1, t * 6));
    return true;
  });
}
