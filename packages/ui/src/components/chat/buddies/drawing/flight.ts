export type Spot = { x: number; y: number };

const PLANE = '<svg viewBox="0 0 26 16" width="24" height="15"><path fill="#fbf7ee" stroke="#8f8a80" stroke-width=".8" stroke-linejoin="round" d="M25 8 1 1l5 7-5 7z"/><path stroke="#8f8a80" stroke-width=".8" d="M6 8h19"/></svg>';

const STEPS = 24;
const EASING = 'cubic-bezier(.35,.1,.45,1)';

const place = ({ x, y }: Spot, degrees: number): string => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${degrees.toFixed(1)}deg)`;

const curve = (from: Spot, to: Spot, bow: number) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const isUpright = Math.abs(dy) > Math.abs(dx);
  const bowX = isUpright ? bow : 0;
  const bowY = isUpright ? 0 : -bow;
  return {
    at: (t: number): Spot => ({ x: from.x + dx * t + bowX * 4 * t * (1 - t), y: from.y + dy * t + bowY * 4 * t * (1 - t) }),
    heading: (t: number): number => Math.atan2(dy + bowY * 4 * (1 - 2 * t), dx + bowX * 4 * (1 - 2 * t)) * 180 / Math.PI,
  };
};

export type Flight = { element: HTMLElement; fly: (milliseconds: number) => void };

export const holdPlane = (layer: HTMLElement, from: Spot, to: Spot, bow: number): Flight => {
  const element = document.createElement('span');
  element.className = 'absolute left-0 top-0 block';
  element.dataset.swarmPlane = '';
  element.innerHTML = PLANE;
  const path = curve(from, to, bow);
  const pose = (t: number): string => place(path.at(t), path.heading(t));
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
