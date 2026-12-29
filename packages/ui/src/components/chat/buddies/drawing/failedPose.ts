import type { BuddyKind } from '../buddyState';
import { COAT_STYLES, CREST, FLAME, FLAME_CORE, FROG, LEAVES, LONG_EARS, ROUND, STEM } from './bodies';
import { fallenHat } from './hat';
import { clamp, createMotionLoop, lerp, prefersStillness, ramp } from './motion';

const GROUND = 41.4;
const DEGREES = 180 / Math.PI;

export type FailedMotion = {
  fail: (instantly: boolean, lift: number) => void;
  grab: (on: boolean) => void;
  push: (movedBy: number) => void;
  stop: () => void;
};

const painted = (x: number, radius: number, content: string, center = 20): string => `<g class="on" data-x="${x}" data-r="${radius}" data-c="${center}">${content}</g>`;
const attached = (x: number, depth: number, content: string): string => `<g class="part" data-x="${x}" data-z="${depth}">${content}</g>`;
const path = (d: string, cls = 'p'): string => `<path class="${cls}" d="${d}"/>`;
const oval = (x: number, y: number, rx: number, ry: number, cls: string): string => `<ellipse class="${cls}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const crossedEye = (x: number, y: number, bodyRadius: number, center?: number): string => (
  painted(x, bodyRadius, `<path class="xx" d="M${x - 2.2} ${y - 2.2}l4.4 4.4M${x + 2.2} ${y - 2.2}l-4.4 4.4"/>`, center)
);
const cheeks = (y: number, bodyRadius: number): string => painted(9.8, bodyRadius, oval(9.8, y, 2.3, 1.5, 'ck')) + painted(30.2, bodyRadius, oval(30.2, y, 2.3, 1.5, 'ck'));
const tongueOut = (y: number, bodyRadius: number): string => (
  painted(20, bodyRadius, `<g class="lick" data-y="${y}"><path class="tongue" d="M20 ${y}h3.2v2.6a1.6 1.6 0 0 1-3.2 0z"/></g><path class="ln" d="M17 ${y}h6"/>`)
);
const face = (eyeY: number, bodyRadius: number, mouthY: number, eyes: readonly [number, number] = [14, 26]): string => (
  cheeks(eyeY + 4.6, bodyRadius) + eyes.map((x) => crossedEye(x, eyeY, bodyRadius)).join('') + tongueOut(mouthY, bodyRadius)
);
const FOOT_X = [14.25, 25.75] as const;
const ARM_X = [31, 9] as const;
const feet = (cls = 'p'): string => FOOT_X.map((x) => attached(x, 0, `<g class="foot" data-x="${x}"><rect class="${cls}" x="${x - 2.75}" y="33" width="5.5" height="8.5" rx="2.7"/></g>`)).join('');
const arms = ARM_X.map((x, index) => attached(x, 0, `<g class="arm" data-x="${x}" data-k="${index ? -1 : 1}"><path class="l1" style="stroke-width:4.6" d="M${x} 27q${index ? -3.5 : 3.5} 3 ${index ? -3 : 3} 9"/></g>`)).join('');

type HullPart = readonly [outline: string, center: number];
type Doll = { grip: number; hull: readonly HullPart[]; drawing: string };

const CAT = 'M5 24C5 14 11 10 20 10S35 14 35 24c0 9-6 13.5-15 13.5S5 33 5 24z';
const CAT_EARS = ['M6 19C6 13 6.7 8.5 7.5 6.2c.5-1.5 1.9-1.7 3-.6l6.5 6.4z', 'M34 19c0-6-.7-10.5-1.5-12.8-.5-1.5-1.9-1.7-3-.6L23 12z'] as const;
const eyeBump = (x: number): string => `M${x - 6.5} 13a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0z`;

const DOLLS = {
  cat: {
    grip: 10,
    hull: [[CAT, 20], [CAT_EARS[0], 11], [CAT_EARS[1], 29]],
    drawing: attached(8, 11, '<path class="l1" style="stroke-width:3.4" d="M14 31.5Q11 33.5 8 33.5c-5.5 0-6.5-4.5-4.8-8.5"/>') + feet() + arms
      + attached(11, 0, path(CAT_EARS[0]) + painted(10.5, 5, path('m9.3 9.4 3 3-2.6 1.8z', 'm3'), 11))
      + attached(29, 0, path(CAT_EARS[1]) + painted(29.5, 5, path('M30.7 9.4l-3 3 2.6 1.8z', 'm3'), 29)) + path(CAT)
      + ([[20, 'M20 11.5v4'], [16.3, 'M16.3 12v2.6'], [23.7, 'M23.7 12v2.6']] as const).map(([x, d]) => painted(x, 9, path(d, 'm4'))).join('')
      + ([[7.7, 'M6.2 21.5l3 .6'], [7.5, 'M6 29.5l3-.6'], [32.3, 'M33.8 21.5l-3 .6'], [32.5, 'M34 29.5l-3-.6']] as const).map(([x, d]) => painted(x, 15, path(d, 'm4'))).join('')
      + painted(20, 14.5, oval(20, 27.2, 5, 3.6, 'm3') + path('M18.7 24.6h2.6L20 26z', 'sp')) + face(20.5, 14.5, 28),
  },
  bunny: {
    grip: 11,
    hull: [[ROUND, 20], [LONG_EARS[0], 13], [LONG_EARS[1], 27]],
    drawing: feet() + arms
      + attached(13, 0, path(LONG_EARS[0]) + painted(13, 4, path('M12.7 5q-.3 3.5.8 7', 'm3l'), 13))
      + attached(27, 0, path(LONG_EARS[1]) + painted(27, 4, path('M27.3 5q.3 3.5-.8 7', 'm3l'), 27))
      + path(ROUND) + painted(20, 12, oval(20, 29, 6.5, 5, 'd4')) + face(21.5, 14.5, 28.2),
  },
  chick: {
    grip: 11,
    hull: [[ROUND, 20]],
    drawing: feet('c2') + arms + path(CREST, 'c2') + path(ROUND) + painted(20, 11, oval(20, 32, 7.5, 4.5, 'm3')) + cheeks(22.8, 14.5)
      + crossedEye(12.8, 18.2, 13.5) + crossedEye(27.2, 18.2, 13.5)
      + painted(20, 15.5, '<path class="beak" d="M15.9 24.5Q20 21.4 24.1 24.5Q22.3 28.1 20 28.3Q17.7 28.1 15.9 24.5z"/><path class="bill" d="M16.7 24.7Q20 26.1 23.3 24.7"/>'),
  },
  frog: {
    grip: 12,
    hull: [[FROG, 20], [eyeBump(12), 12], [eyeBump(28), 28]],
    drawing: feet() + arms + path(FROG) + painted(20, 11.5, oval(20, 32.3, 9, 4.6, 'm3')) + painted(20, 9, oval(20, 17.5, 1.3, 1.3, 'd4'))
      + painted(31.8, 15.5, oval(31.8, 26, 1.3, 1.3, 'd4')) + painted(8.2, 15.5, oval(8.2, 27.5, 1.3, 1.3, 'd4'))
      + attached(12, 0, path(eyeBump(12)) + crossedEye(12, 13, 6.5, 12)) + attached(28, 0, path(eyeBump(28)) + crossedEye(28, 13, 6.5, 28))
      + cheeks(22.5, 15) + tongueOut(25, 15),
  },
} satisfies Partial<Record<BuddyKind, Doll>>;

type EndingView = { ended: number; held: number; elapsed: number; height: number; tilt: number; loose: number };
type Find = (selector: string) => SVGElement[];
type Ending = {
  grip: number;
  duration: number;
  busyFor: number;
  gravity: number;
  squash: number;
  drawing: string;
  show: (find: Find, view: EndingView) => void;
};

const mix = (from: string, to: string, amount: number): string => {
  const goals = to.match(/-?[\d.]+/g) ?? [];
  let index = 0;
  return from.replace(/-?[\d.]+/g, (value) => {
    const goal = Number(goals[index]);
    index += 1;
    return lerp(Number(value), goal, amount).toFixed(2);
  });
};
const scaledAbout = (x: number, y: number, sx: number, sy: number, dy: number): string => `translate(${x} ${(y + dy).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-x} ${-y})`;
const set = (elements: readonly SVGElement[], name: string, value: string): void => {
  for (const element of elements) element.setAttribute(name, value);
};
const fade = (elements: readonly SVGElement[], opacity: number): void => {
  for (const element of elements) element.style.opacity = String(opacity);
};
const drawPuff = (puff: SVGElement, opacity: number, x: number, y: number, radius: number): void => {
  puff.style.opacity = String(opacity);
  puff.setAttribute('cx', x.toFixed(2));
  puff.setAttribute('cy', y.toFixed(2));
  puff.setAttribute('r', radius.toFixed(2));
};
const puffs = (count: number): string => '<circle class="puff"/>'.repeat(count);
const drooping = (find: Find, { ended, held, tilt, loose }: EndingView): void => {
  find('.foot').forEach((foot, index) => {
    const x = FOOT_X[index];
    foot.setAttribute('transform', `translate(${x} 34) rotate(${((index ? -1 : 1) * 62 * ended * (1 - held) - tilt * held + loose).toFixed(1)}) scale(1 ${(1 + 0.4 * held).toFixed(3)}) translate(${-x} -34)`);
  });
  find('.arm').forEach((limb, index) => {
    limb.setAttribute('transform', `rotate(${((index ? -1 : 1) * 75 * (1 - held) - tilt * held + loose * 1.3).toFixed(1)} ${ARM_X[index]} 27)`);
  });
};

const SHEET_UP = 'M6 20.5C6 12.8 12.3 6.5 20 6.5C27.7 6.5 34 12.8 34 20.5C34 26 34 31 34 36.5C34 38.9 31.9 40.8 29.3 40.8C26.8 40.8 24.7 38.9 24.7 36.5C24.7 38.9 22.6 40.8 20 40.8C17.4 40.8 15.3 38.9 15.3 36.5C15.3 38.9 13.2 40.8 10.7 40.8C8.1 40.8 6 38.9 6 36.5C6 31 6 26 6 20.5z';
const SHEET_HEAP = 'M4 35.5C7 30.5 12 31.5 19 29.5C27 28 31 32.5 35 35C37.5 36.2 40 37.5 40.5 39.2C41 41 38 41.4 35 41.2C31 41 29 39.6 26.5 40C25 41.4 22 41.4 20 41.2C17 41 15.5 39.6 13.5 40C11 41.4 7 41.4 3.5 41.2C0 41.2 -1 40 -0.5 38.8C0 37.5 2 37 4 35.5z';
const SHEET_HUNG = 'M9.6 21C9.9 13.4 14 7.6 20 7.6C26 7.6 30.1 13.4 29.5 21C31 27 31.5 33 32.5 39.5C32.3 41.5 30 42.5 28.3 42C26.5 41.5 25 40 24.2 38C24 41 22 43.5 20 43.5C18 43.5 16 41 15.8 38C15 40 13.5 41.5 11.7 42C10 42.5 7.7 41.5 7.5 39.5C8.5 33 9 27 10.5 21z';
const FOLDS_HEAP = 'M12 38.5Q14 33.5 12.5 32.5M29 38.7Q28 35 30.5 33.5';
const FOLDS_HUNG = 'M13.5 39Q12.8 35.5 13.6 32.5M26.5 39Q27.2 35.5 26.4 32.5';
const CAP_UP = 'M3 15.3C3 6.3 10.5 0.8 20 0.8C29.5 0.8 37 6.3 37 15.3C37 18.3 34.4 19.3 32 19.3C24 19.3 16 19.3 8 19.3C5.6 19.3 3 18.3 3 15.3z';
const CAP_DROOPED = 'M1.5 18C1.5 9 9 5.5 19 5C30 4.5 38.5 9.5 39 18.5C39.2 22.5 36 23 33.5 21.5C26 17.5 15 17.5 7 21C4.5 22.3 1.5 22 1.5 18z';
const STALK_UP = 'M20 13C20 11 20 10 20 8';
const STALK_BENT = 'M20 13C20.5 5 27 3 31 9.5';
const SPORE_X = [-15, -11, -7, -4, 0, 4, 8, 12, 16] as const;

const ENDINGS = {
  wisp: {
    grip: 28, duration: 1.25, busyFor: 6, gravity: 1, squash: 0,
    drawing: `<g class="mv"><g class="fl">${path(FLAME)}${path(FLAME_CORE, 'm3')}</g><g class="coal"><path fill="#4a4341" d="M8 34.5C7.5 31 10 29.5 12.5 28.3 15 26 18.5 27.3 21 26.3 25 25.3 27.5 28 30 29.5 32.5 31 33 34 31.8 37 30.8 40 27.5 41.3 20 41.3S9 40.3 8 34.5z"/><path fill="#5f5653" d="M12.5 28.3C15 26 18.5 27.3 21 26.3 25 25.3 27.5 28 30 29.5 26 30.3 22 28.6 18.5 29.4 16 30 14 29.5 12.5 28.3z"/><path class="crack" d="M9.5 35.5l3 1.5 1 3M30.5 33l-2.5 2.5 1 3.5M23.5 27l1 2.5"/></g><g class="fc">${cheeks(26.6, 14)}<path class="ln" d="M17 28.6h6"/><path class="ln" d="M11.6 22.5q2.4 1.8 4.8 0M23.6 22.5q2.4 1.8 4.8 0"/></g></g><g class="smoke">${puffs(7)}</g>`,
    show: (find, { ended, held, elapsed, height }) => {
      const flicker = Math.sin(elapsed * 27) * 0.1 + Math.sin(elapsed * 17) * 0.08;
      const unrest = 4 * ended * (1 - ended);
      const coal = ramp(ended, 0.15, 0.6);
      set(find('.fl'), 'transform', `translate(20 ${(39.5 - 11 * ramp(ended, 0.2, 0.8)).toFixed(2)}) skewX(${(flicker * 70 * unrest).toFixed(1)}) scale(${Math.max(0.001, (1 - ended) * (1 - 0.25 * unrest)).toFixed(3)} ${Math.max(0.001, (1 - ended) * (1 + flicker * unrest)).toFixed(3)}) translate(-20 -39.5)`);
      fade(find('.fl'), ended > 0.985 ? 0 : 1);
      fade(find('.coal'), coal);
      fade(find('.crack'), clamp(0.25 + 0.75 * Math.exp(-Math.max(0, elapsed - 1) * 0.7) + held * 0.6, 0, 1));
      fade(find('.ck'), 0.6 * (1 - coal));
      set(find('.fc'), 'transform', scaledAbout(20, 24, lerp(1, 0.85, coal), lerp(1, 0.9, coal), 9.5 * coal));
      for (const part of find('.fc')) part.style.setProperty('--e', `color-mix(in srgb,#2a201d ${(100 - coal * 100).toFixed(0)}%,#f3a765)`);
      find('.puff').forEach((puff, index) => {
        const age = (elapsed - 1 - index * 0.5) / 1.7;
        if (age <= 0 || age >= 1) puff.style.opacity = '0';
        else drawPuff(puff, 0.42 * Math.sin(Math.PI * Math.sqrt(age)), 20 + Math.sin(age * 5 + index) * 3 * age + (index % 2 ? 1 : -1), 26 + height - age * 24, 1.3 + age * 3);
      });
    },
  },
  ghost: {
    grip: 6, duration: 0.6, busyFor: 3.4, gravity: 0.3, squash: 2.2,
    drawing: `<g class="soul"><g transform="scale(.36)">${path(SHEET_UP)}${oval(14, 20, 2.8, 3.7, 'sp')}${oval(26, 20, 2.8, 3.7, 'sp')}</g></g><g class="mv"><path class="p sheet" d="${SHEET_UP}"/><path class="crease"/><g class="fc">${cheeks(24.6, 14)}${[14, 26].map((x) => crossedEye(x, 20, 14)).join('')}<path class="ln" d="M17 27.3h6"/></g></g>`,
    show: (find, { ended, held, elapsed }) => {
      const heap = ended * (1 - held);
      const age = (elapsed - 0.55) / 2.5;
      set(find('.sheet'), 'd', mix(mix(SHEET_UP, SHEET_HEAP, ended), SHEET_HUNG, held));
      set(find('.crease'), 'd', mix(FOLDS_HEAP, FOLDS_HUNG, held));
      fade(find('.crease'), 0.16 * ramp(ended, 0.6, 1));
      set(find('.fc'), 'transform', scaledAbout(20, 23, 1 + 0.02 * heap - 0.14 * held, 1 - 0.3 * heap + 0.05 * held, 12.7 * heap + 5 * held));
      fade(find('.soul'), age > 0 && age < 1 ? 0.6 * Math.min(1, age * 6) * Math.min(1, (1 - age) * 2) : 0);
      set(find('.soul'), 'transform', `translate(${(12.8 + Math.sin(age * 8) * 2.5).toFixed(2)} ${(20 - age * 36).toFixed(2)})`);
    },
  },
  sprout: {
    grip: 12, duration: 1, busyFor: 2.8, gravity: 1, squash: 1,
    drawing: `<g class="mv"><g class="ft">${feet()}</g><g class="bd">${arms}<path class="l2 stalk" style="stroke-width:2.6"/><g class="la">${path(LEAVES[0], 'c2')}</g>${path(ROUND)}<path class="m4" style="stroke-width:1.1" d="M10 31.5q2 1.5 4 1.5M27 15q2 .8 3 2.3"/>${face(21.5, 14.5, 28.2)}</g></g><g class="lb">${path(LEAVES[1], 'c2')}</g>`,
    show: (find, view) => {
      const { ended, held, elapsed, tilt, loose } = view;
      const sag = ended * (1 - held);
      const sx = 1 + 0.07 * sag - 0.03 * held;
      const sy = 1 - 0.16 * sag + 0.04 * held;
      const dy = 3.6 * sag;
      const tip = [lerp(20, 31, ended), lerp(8, 9.5, ended)] as const;
      const fallen = clamp((elapsed - 0.8) / 1.5, 0, 1);
      const x = 20 + (tip[0] - 20) * sx;
      const y = 37.5 + dy + (tip[1] - 37.5) * sy;
      set(find('.bd'), 'transform', scaledAbout(20, 37.5, sx, sy, dy));
      set(find('.ft'), 'transform', `translate(0 ${dy.toFixed(2)})`);
      drooping(find, view);
      set(find('.stalk'), 'd', mix(STALK_UP, STALK_BENT, ended));
      set(find('.la'), 'transform', `translate(${tip[0]} ${tip[1]}) rotate(${(ended * 118 - tilt * held + loose).toFixed(1)}) translate(-20 -8)`);
      set(find('.lb'), 'transform', `translate(${(x + fallen * 11 + Math.sin(fallen * 11) * 4 * (1 - fallen)).toFixed(2)} ${lerp(y, 41, fallen * fallen * 0.4 + fallen * 0.6).toFixed(2)}) rotate(${(lerp(0, -30, ended) + Math.cos(fallen * 11) * 28 * fallen * (1 - fallen) * 2 + fallen * 62).toFixed(1)}) translate(-20 -9.2)`);
    },
  },
  mushroom: {
    grip: 4, duration: 0.75, busyFor: 2.6, gravity: 1, squash: 2.4,
    drawing: `<g class="mv"><g class="ft">${feet()}</g><g class="bd">${arms}${path(STEM)}<path class="shade" d="M9.4 20h21.2"/>${face(25, 11.5, 31, [14.5, 25.5])}</g><g class="cp"><path class="c2 cap"/><g class="dots">${oval(12, 9.8, 3, 3, 'm3')}${oval(22.5, 6.3, 2.2, 2.2, 'm3')}${oval(30, 12.8, 2.6, 2.6, 'm3')}</g></g></g><g class="smoke spores">${puffs(SPORE_X.length)}</g>`,
    show: (find, view) => {
      const { ended, held, elapsed } = view;
      const sag = ended * (1 - held);
      const dy = 3.6 * sag;
      set(find('.bd'), 'transform', scaledAbout(20, 37.5, 1 + 0.08 * sag - 0.04 * held, 1 - 0.25 * sag + 0.05 * held, dy));
      set(find('.ft'), 'transform', `translate(0 ${dy.toFixed(2)})`);
      drooping(find, view);
      set(find('.cap'), 'd', mix(CAP_UP, CAP_DROOPED, ended));
      set(find('.dots'), 'transform', `translate(0 ${(3.8 * ended).toFixed(2)})`);
      set(find('.cp'), 'transform', `translate(0 ${(10 * sag).toFixed(2)}) rotate(${(7 * ended).toFixed(1)} 20 19)`);
      find('.puff').forEach((puff, index) => {
        const age = (elapsed - 0.5 - (index % 3) * 0.08) / 1.7;
        const spread = 1 - (1 - age) ** 3;
        if (age <= 0 || age >= 1) puff.style.opacity = '0';
        else drawPuff(puff, 0.75 * (1 - age), 20 + SPORE_X[index] * (0.5 + spread), 29 - spread * (9 + index * 5 % 8) + age * age * 5, index % 2 ? 0.9 : 1.3);
      });
    },
  },
} satisfies Partial<Record<BuddyKind, Ending>>;

const inSteps = (tick: (seconds: number) => void, draw: () => void) => (seconds: number): void => {
  const count = Math.ceil(seconds / 0.002);
  for (let index = 0; index < count; index += 1) tick(seconds / count);
  draw();
};
const SETTLED_FRAMES = 450;

const createEnding = (doll: SVGElement, ending: Ending): FailedMotion => {
  const HANGING = -0.16;
  const found = new Map<string, SVGElement[]>();
  const find: Find = (selector) => {
    const known = found.get(selector) ?? [...doll.querySelectorAll<SVGElement>(selector)];
    found.set(selector, known);
    return known;
  };
  let elapsed = 0;
  let picked = 0;
  let pickedSpeed = 0;
  let height = 0;
  let fallSpeed = 0;
  let tilt = 0;
  let turnSpeed = 0;
  let stretch = 1;
  let stretchSpeed = 0;
  let loose = 0;
  let looseSpeed = 0;
  let landed = false;
  let held = false;

  const draw = () => {
    set(find('.mv'), 'transform', `translate(20 ${(GROUND + height).toFixed(2)}) scale(${(1 / stretch).toFixed(4)} ${stretch.toFixed(4)}) translate(-20 ${-GROUND}) rotate(${(tilt * DEGREES).toFixed(2)} 20 ${ending.grip})`);
    ending.show(find, { ended: ramp(elapsed, 0, ending.duration), held: clamp(picked, 0, 1.1), elapsed, height, tilt: tilt * DEGREES, loose: loose * DEGREES });
  };
  const tick = (dt: number) => {
    const turnBefore = turnSpeed;
    elapsed += dt;
    if (ending.squash && !landed && elapsed >= ending.duration * 0.85) {
      landed = true;
      if (!held) stretchSpeed -= ending.squash;
    }
    if (held) {
      fallSpeed += (-(height + 8) * 150 - fallSpeed * 22) * dt;
      height += fallSpeed * dt;
      turnSpeed += (-95 * Math.sin(tilt - HANGING) - 15 * turnSpeed) * dt;
    } else {
      fallSpeed += 620 * ending.gravity * dt;
      height += fallSpeed * dt;
      if (height >= 0) {
        if (fallSpeed > 25) stretchSpeed -= Math.min(4, fallSpeed * 0.035);
        height = 0;
        fallSpeed = 0;
      }
      turnSpeed += (-120 * tilt - 20 * turnSpeed) * dt;
    }
    tilt += turnSpeed * dt;
    const inAir = held || height < -1.5 ? 1 : 0;
    pickedSpeed += ((inAir - picked) * 220 - 28 * pickedSpeed) * dt;
    picked += pickedSpeed * dt;
    stretchSpeed += (-(stretch - 1) * 480 - 26 * stretchSpeed) * dt;
    stretch = clamp(stretch + stretchSpeed * dt, 0.72, 1.12);
    looseSpeed += ((clamp(-(turnSpeed - turnBefore) / Math.max(dt, 1e-4) * 0.0012 - turnSpeed * 0.05, -0.4, 0.4) - loose) * 130 - 17 * looseSpeed) * dt;
    loose += looseSpeed * dt;
  };
  const advance = inSteps(tick, draw);
  const loop = createMotionLoop(advance, () => (
    elapsed > ending.busyFor && Math.abs(stretchSpeed) < 0.02 && Math.abs(stretch - 1) < 0.002 && Math.abs(turnSpeed) < 0.01
    && Math.abs(pickedSpeed) < 0.02 && Math.abs(loose) < 0.004 && Math.abs(fallSpeed) < 0.05
  ));
  const go = (instantly: boolean) => {
    if (!instantly) return loop.run();
    for (let index = 0; index < SETTLED_FRAMES; index += 1) advance(0.016);
  };
  return {
    fail: (instantly, lift) => {
      height = -lift;
      draw();
      go(instantly || prefersStillness());
    },
    grab: (on) => {
      if (on === held) return;
      held = on;
      go(prefersStillness());
    },
    push: (movedBy) => {
      if (!held || prefersStillness()) return;
      turnSpeed -= clamp(movedBy, -12, 12) * 0.03;
      loop.run();
    },
    stop: loop.stop,
  };
};

type HullPoint = readonly [x: number, y: number, center: number];
const HULL_SAMPLES = 40;
const FOOT_POINTS = [[-7, 15.4], [7, 15.4]] as const;
const hullPoints = (hull: readonly HullPart[]): HullPoint[] => hull.flatMap(([outline, center]) => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  element.setAttribute('d', outline);
  const length = element.getTotalLength();
  return Array.from({ length: HULL_SAMPLES }, (_, index): HullPoint => {
    const point = element.getPointAtLength(length * index / HULL_SAMPLES);
    return [point.x - center, point.y - 26, center - 20];
  });
});

const createFall = (doll: SVGElement, { grip, hull }: Doll): FailedMotion => {
  const LYING = Math.PI / 2;
  const FACE_UP = 0.8;
  const HANGING = -0.24;
  const STRETCHED = 1.07;
  const all = (selector: string) => [...doll.querySelectorAll<SVGElement>(selector)];
  const read = (element: SVGElement, name: string) => Number(element.dataset[name]);
  const marks = all('.on').map((element) => {
    const center = read(element, 'c');
    const radius = read(element, 'r');
    const x = read(element, 'x');
    return { element, center, radius, x, angle: Math.asin((x - center) / radius) };
  });
  const parts = all('.part').map((element) => ({ element, x: read(element, 'x'), depth: read(element, 'z') }));
  const toes = all('.foot').map((element) => ({ element, x: read(element, 'x') }));
  const limbs = all('.arm').map((element) => ({ element, x: read(element, 'x'), side: read(element, 'k') }));
  const tongues = all('.lick').map((element) => ({ element, y: read(element, 'y') }));
  const outline = hullPoints(hull);

  let tilt = 0.04;
  let turnSpeed = 0.8;
  let roll = 0;
  let rollSpeed = 0;
  let x = 20;
  let y = 26;
  let fallSpeed = 0;
  let stretch = 1;
  let stretchSpeed = 0;
  let gripX = 20;
  let gripY = 0;
  let gripSpeedX = 0;
  let gripSpeedY = 0;
  let loose = 0;
  let looseSpeed = 0;
  let tuck = 1;
  let held = false;
  let down = false;
  let landed = true;

  const lowest = () => {
    const sin = Math.sin(tilt);
    const cos = Math.cos(tilt);
    const facing = Math.cos(roll);
    let low = -99;
    for (const [px, py, center] of outline) low = Math.max(low, (px + center * facing) * sin + py * cos);
    for (const [px, py] of FOOT_POINTS) low = Math.max(low, px * facing * sin + py * cos);
    return low;
  };
  const draw = () => {
    const facing = Math.cos(roll);
    const sideways = Math.sin(roll);
    doll.setAttribute('transform', `translate(${x.toFixed(2)} ${GROUND}) scale(${(1 / stretch).toFixed(4)} ${stretch.toFixed(4)}) translate(0 ${(y - GROUND).toFixed(2)}) rotate(${(tilt * DEGREES).toFixed(2)}) translate(-20 -26)`);
    for (const mark of marks) {
      const toward = Math.cos(mark.angle - roll);
      mark.element.style.visibility = toward < 0.06 ? 'hidden' : 'visible';
      mark.element.setAttribute('transform', `translate(${(mark.center + mark.radius * Math.sin(mark.angle - roll)).toFixed(2)} 0) scale(${Math.max(0.01, toward / Math.cos(mark.angle)).toFixed(3)} 1) translate(${-mark.x} 0)`);
    }
    for (const part of parts) part.element.setAttribute('transform', `translate(${((part.x - 20) * (facing - 1) + part.depth * sideways).toFixed(2)} 0)`);
    const sag = clamp(-tilt * DEGREES, -35, 35) * (1 - tuck);
    const droop = sag - 34 * tuck * clamp((tilt - 0.6) / 0.9, 0, 1);
    const longer = lerp(1, 1.15 + 0.3 * (1 - tuck), clamp(Math.abs(tilt) * 3, 0, 1));
    for (const toe of toes) toe.element.setAttribute('transform', `translate(${toe.x} ${(34 + 1.2 * (1 - tuck)).toFixed(2)}) rotate(${(loose * DEGREES + droop).toFixed(1)}) scale(1 ${longer.toFixed(3)}) translate(${-toe.x} -34)`);
    for (const limb of limbs) limb.element.setAttribute('transform', `rotate(${(limb.side * tuck * 75 + loose * DEGREES * 1.3 + sag).toFixed(1)} ${limb.x} 27)`);
    for (const tongue of tongues) tongue.element.setAttribute('transform', `rotate(${clamp(-tilt * DEGREES * 0.8, -80, 80).toFixed(1)} 21.6 ${tongue.y})`);
  };
  const hang = (dt: number) => {
    const reach = 26 - grip;
    gripSpeedX += (-(gripX - 20) * 150 - gripSpeedX * 24) * dt;
    gripSpeedY += (-(gripY - (grip - 10)) * 150 - gripSpeedY * 24) * dt;
    gripX += gripSpeedX * dt;
    gripY += gripSpeedY * dt;
    turnSpeed += (-95 * Math.sin(tilt - HANGING) - 15 * turnSpeed) * dt;
    tilt += turnSpeed * dt;
    rollSpeed += (-60 * roll - 12 * rollSpeed) * dt;
    roll += rollSpeed * dt;
    x = gripX - reach * Math.sin(tilt);
    y = gripY + reach * Math.cos(tilt);
    fallSpeed = 0;
    landed = false;
  };
  const topple = (dt: number) => {
    if (tilt < LYING) {
      turnSpeed += 70 * Math.max(Math.sin(tilt), 0.14) * dt;
      tilt += turnSpeed * dt;
      if (tilt < LYING) return;
      stretchSpeed -= turnSpeed * 0.42;
      if (!down) rollSpeed += turnSpeed * 0.5;
      down = true;
      tilt = LYING;
      turnSpeed = turnSpeed > 1.2 ? -turnSpeed * 0.3 : 0;
    } else if (tilt > LYING) {
      turnSpeed = 0;
      tilt += (LYING - tilt) * (1 - Math.exp(-dt * 14));
      if (tilt - LYING < 0.004) tilt = LYING;
      down = true;
    } else if (turnSpeed < 0) {
      tilt += turnSpeed * dt;
    }
  };
  const drop = (dt: number) => {
    fallSpeed += 620 * dt;
    y += fallSpeed * dt;
    const rest = GROUND - lowest();
    if (y >= rest) {
      if (!landed && fallSpeed > 25) stretchSpeed -= fallSpeed * 0.05;
      landed = true;
      y = rest;
      fallSpeed = 0;
    }
    if (landed) topple(dt);
    else tilt += turnSpeed * dt;
    if (down) {
      rollSpeed += (-44 * (roll - FACE_UP) - 4.6 * rollSpeed) * dt;
      roll += rollSpeed * dt;
    }
    x += (20 + 4.5 * clamp(tilt / LYING, 0, 1) - x) * (1 - Math.exp(-dt * 9));
  };
  const tick = (dt: number) => {
    const turnBefore = turnSpeed;
    if (held) hang(dt);
    else drop(dt);
    stretchSpeed += (-(stretch - (held ? STRETCHED : 1)) * 480 - 22 * stretchSpeed) * dt;
    stretch = clamp(stretch + stretchSpeed * dt, 0.72, 1.12);
    const pull = (held ? -turnSpeed * 0.07 : 0) - (turnSpeed - turnBefore) / Math.max(dt, 1e-4) * 0.0012;
    looseSpeed += ((clamp(pull, -0.7, 0.7) - loose) * 130 - 17 * looseSpeed) * dt;
    loose += looseSpeed * dt;
    tuck += ((held ? 0 : 1) - tuck) * (1 - Math.exp(-dt * (held ? 12 : 16)));
  };
  const advance = inSteps(tick, draw);
  const loop = createMotionLoop(advance, () => (
    Math.abs(stretchSpeed) < 0.02 && Math.abs(stretch - (held ? STRETCHED : 1)) < 0.002 && Math.abs(looseSpeed) < 0.02 && Math.abs(loose) < 0.004
    && Math.abs(turnSpeed) < 0.01 && Math.abs(rollSpeed) < 0.01
    && (held ? Math.abs(gripSpeedY) < 0.05 && Math.abs(tilt - HANGING) < 0.005 && tuck < 0.01 : down && tilt === LYING && Math.abs(roll - FACE_UP) < 0.004 && tuck > 0.99)
  ));
  const go = (instantly: boolean) => {
    if (!instantly) return loop.run();
    for (let index = 0; index < SETTLED_FRAMES; index += 1) advance(0.016);
  };
  return {
    fail: (instantly, lift) => {
      y = GROUND - lowest() - lift;
      landed = lift < 0.5;
      draw();
      go(instantly || prefersStillness());
    },
    grab: (on) => {
      if (on === held) return;
      held = on;
      if (on) {
        const reach = 26 - grip;
        gripX = x + reach * Math.sin(tilt);
        gripY = y - reach * Math.cos(tilt);
        gripSpeedX = 0;
        gripSpeedY = 0;
        down = false;
      } else {
        landed = false;
        turnSpeed += 0.6;
      }
      go(prefersStillness());
    },
    push: (movedBy) => {
      if (!held || prefersStillness()) return;
      turnSpeed -= clamp(movedBy, -12, 12) * 0.03;
      loop.run();
    },
    stop: loop.stop,
  };
};

const isEndingKind = (kind: BuddyKind): kind is keyof typeof ENDINGS => kind in ENDINGS;

const drawingOf = (kind: BuddyKind): string => (isEndingKind(kind) ? ENDINGS[kind].drawing : DOLLS[kind].drawing);

export const drawFailed = (kind: BuddyKind, hasHat: boolean): string => (
  `<div class="v" data-k="${kind}"><svg viewBox="0 0 40 44" aria-hidden="true"><g class="doll">${drawingOf(kind)}</g>${hasHat ? fallenHat(kind) : ''}</svg></div>`
);

export const createFailedMotion = (doll: SVGElement, kind: BuddyKind): FailedMotion => (
  isEndingKind(kind) ? createEnding(doll, ENDINGS[kind]) : createFall(doll, DOLLS[kind])
);

export const FAILED_STYLES = `${COAT_STYLES}
.v{--n1:color-mix(in srgb,var(--r1) 38%,#7d7f88);--n2:color-mix(in srgb,var(--r2) 38%,#6d6f78);--n3:color-mix(in srgb,var(--r3) 45%,#8d8f98);--n4:color-mix(in srgb,var(--r4) 38%,#5d5f68);animation:drain .35s}
.v[data-k=wisp]{--n1:var(--r1);--n3:var(--r3);animation:none}.v[data-k=sprout]{--n1:color-mix(in srgb,var(--r1) 55%,#77716a);--n2:#8f7140;animation-duration:1s}.v[data-k=mushroom]{--n1:#b9ab97;--n2:#80503f;--n3:#c9b7a0;animation-duration:1s}
.p{fill:var(--n1)}.p.c2{fill:var(--n2)}.l1,.l2{fill:none;stroke-linecap:round}.l1{stroke:var(--n1)}.l2{stroke:var(--n2)}
.ln,.xx{fill:none;stroke:var(--e);stroke-width:1.5;stroke-linecap:round}.xx{stroke-width:2}.tongue{fill:#d9788a}.shade{fill:none;stroke:var(--e);stroke-width:2;opacity:.3}.ck{fill:#e0526a}.beak,.ck{opacity:.6}
.puff{fill:#a7a19b;opacity:0}.spores .puff{fill:#d9c7a4}.soul{opacity:0;pointer-events:none}.crack,.crease{fill:none;stroke:#f08a3c;stroke-width:1.1;stroke-linecap:round;stroke-linejoin:round}.crease{stroke:#2a201d;stroke-width:1.3}
@keyframes drain{0%{--n1:var(--r1);--n2:var(--r2);--n3:var(--r3);--n4:var(--r4)}}
@media(prefers-reduced-motion:reduce){.v{animation:none}}`;
