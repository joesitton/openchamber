import { lerp } from './motion';
import { oval } from './shapes';

export type HullPart = readonly [outline: string, center: number];
export type Doll = { grip: number; hull: readonly HullPart[]; drawing: string };

export type EndingView = { ended: number; held: number; elapsed: number; height: number; tilt: number; loose: number };
export type Find = (selector: string) => SVGElement[];
export type Ending = {
  grip: number;
  duration: number;
  busyFor: number;
  gravity: number;
  squash: number;
  drawing: string;
  show: (find: Find, view: EndingView) => void;
};

const FOOT_X = [14.25, 25.75] as const;
const ARM_X = [31, 9] as const;

export const painted = (x: number, radius: number, content: string, center = 20): string => `<g class="on" data-x="${x}" data-r="${radius}" data-c="${center}">${content}</g>`;
export const attached = (x: number, depth: number, content: string): string => `<g class="part" data-x="${x}" data-z="${depth}">${content}</g>`;
export const path = (d: string, cls = 'p'): string => `<path class="${cls}" d="${d}"/>`;
export const crossedEye = (x: number, y: number, bodyRadius: number, center?: number): string => (
  painted(x, bodyRadius, `<path class="xx" d="M${x - 2.2} ${y - 2.2}l4.4 4.4M${x + 2.2} ${y - 2.2}l-4.4 4.4"/>`, center)
);
export const cheeks = (y: number, bodyRadius: number, [left, right]: readonly [number, number] = [9.8, 30.2]): string => (
  painted(left, bodyRadius, oval(left, y, 2.3, 1.5, 'ck')) + painted(right, bodyRadius, oval(right, y, 2.3, 1.5, 'ck'))
);
export const tongueOut = (y: number, bodyRadius: number): string => (
  painted(20, bodyRadius, `<g class="lick" data-y="${y}"><path class="tongue" d="M20 ${y}h3.2v2.6a1.6 1.6 0 0 1-3.2 0z"/></g><path class="ln" d="M17 ${y}h6"/>`)
);
export const face = (eyeY: number, bodyRadius: number, mouthY: number, eyes: readonly [number, number] = [14, 26]): string => (
  cheeks(eyeY + 4.6, bodyRadius) + eyes.map((x) => crossedEye(x, eyeY, bodyRadius)).join('') + tongueOut(mouthY, bodyRadius)
);
export const asleep = (eyeY: number, mouthY: number, [left, right]: readonly [number, number]): string => (
  `<path class="ln" d="M17 ${mouthY}h6M${left - 2.4} ${eyeY}q2.4 1.8 4.8 0M${right - 2.4} ${eyeY}q2.4 1.8 4.8 0"/>`
);
export const looseFoot = (x: number, content: string): string => attached(x, 0, `<g class="foot" data-x="${x}">${content}</g>`);
export const looseArm = (x: number, content: string, tuck = 1): string => attached(x, 0, `<g class="arm" data-x="${x}" data-k="${x < 20 ? -tuck : tuck}">${content}</g>`);
export const feet = (cls = 'p'): string => FOOT_X.map((x) => looseFoot(x, `<rect class="${cls}" x="${x - 2.75}" y="33" width="5.5" height="8.5" rx="2.7"/>`)).join('');
export const arms = ARM_X.map((x, index) => looseArm(x, `<path class="l1" style="stroke-width:4.6" d="M${x} 27q${index ? -3.5 : 3.5} 3 ${index ? -3 : 3} 9"/>`)).join('');

export const mix = (from: string, to: string, amount: number): string => {
  const goals = to.match(/-?[\d.]+/g) ?? [];
  let index = 0;
  return from.replace(/-?[\d.]+/g, (value) => {
    const goal = Number(goals[index]);
    index += 1;
    return lerp(Number(value), goal, amount).toFixed(2);
  });
};
export const scaledAbout = (x: number, y: number, sx: number, sy: number, dy: number): string => `translate(${x} ${(y + dy).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-x} ${-y})`;
export const turnedAbout = (degrees: number, x: number, y: number): string => `rotate(${degrees.toFixed(1)} ${x} ${y})`;
export const set = (elements: readonly SVGElement[], name: string, value: string): void => {
  for (const element of elements) element.setAttribute(name, value);
};
export const fade = (elements: readonly SVGElement[], opacity: number): void => {
  for (const element of elements) element.style.opacity = String(opacity);
};
export const drawPuff = (puff: SVGElement, opacity: number, x: number, y: number, radius: number): void => {
  puff.style.opacity = String(opacity);
  puff.setAttribute('cx', x.toFixed(2));
  puff.setAttribute('cy', y.toFixed(2));
  puff.setAttribute('r', radius.toFixed(2));
};
export const puffs = (count: number): string => '<circle class="puff"/>'.repeat(count);
export const drooping = (find: Find, { ended, held, tilt, loose }: EndingView): void => {
  find('.foot').forEach((foot, index) => {
    const x = FOOT_X[index];
    foot.setAttribute('transform', `translate(${x} 34) rotate(${((index ? -1 : 1) * 62 * ended * (1 - held) - tilt * held + loose).toFixed(1)}) scale(1 ${(1 + 0.4 * held).toFixed(3)}) translate(${-x} -34)`);
  });
  find('.arm').forEach((limb, index) => {
    limb.setAttribute('transform', `rotate(${((index ? -1 : 1) * 75 * (1 - held) - tilt * held + loose * 1.3).toFixed(1)} ${ARM_X[index]} 27)`);
  });
};
