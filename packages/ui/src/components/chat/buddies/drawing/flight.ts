type FlightItem = 'plane' | 'letter';
export type Spot = { x: number; y: number };

const DRAWINGS = {
  plane: '<svg viewBox="0 0 26 16" width="24" height="15"><path fill="#fbf7ee" stroke="#8f8a80" stroke-width=".8" stroke-linejoin="round" d="M25 8 1 1l5 7-5 7z"/><path stroke="#8f8a80" stroke-width=".8" d="M6 8h19"/></svg>',
  letter: '<svg viewBox="0 0 24 18" width="20" height="15"><rect x="1" y="1" width="22" height="16" rx="2" fill="#fbf7ee" stroke="#8f8a80"/><path d="m2 3 10 7L22 3" fill="none" stroke="#8f8a80" stroke-width="1.3"/></svg>',
} as const;

const STEPS = 24;
const EASING = 'cubic-bezier(.35,.1,.45,1)';

const place = ({ x, y }: Spot, degrees: number): string => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${degrees.toFixed(1)}deg)`;

const curve = (item: FlightItem, from: Spot, to: Spot, bow: number) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const isUpright = item === 'plane' && Math.abs(dy) > Math.abs(dx);
  const bowX = isUpright ? bow : 0;
  const bowY = isUpright ? 0 : -bow;
  return {
    at: (t: number): Spot => ({ x: from.x + dx * t + bowX * 4 * t * (1 - t), y: from.y + dy * t + bowY * 4 * t * (1 - t) }),
    heading: (t: number): number => Math.atan2(dy + bowY * 4 * (1 - 2 * t), dx + bowX * 4 * (1 - 2 * t)) * 180 / Math.PI,
  };
};

export type Flight = { element: HTMLElement; fly: (milliseconds: number) => void };

export const holdItem = (layer: HTMLElement, item: FlightItem, from: Spot, to: Spot, bow: number): Flight => {
  const element = document.createElement('span');
  element.className = 'absolute left-0 top-0 block';
  element.dataset.swarmMail = item;
  element.innerHTML = DRAWINGS[item];
  const path = curve(item, from, to, bow);
  const pose = (t: number): string => place(path.at(t), item === 'plane' ? path.heading(t) : 0);
  element.style.transform = pose(0);
  layer.append(element);
  element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
  return {
    element,
    fly: (milliseconds) => {
      element.style.transform = pose(1);
      element.animate(Array.from({ length: STEPS + 1 }, (_, step) => ({ transform: pose(step / STEPS) })), { duration: milliseconds, easing: EASING });
    },
  };
};
