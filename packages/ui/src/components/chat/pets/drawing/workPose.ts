import { afterDelay } from '@/lib/timing/afterDelay';
import type { PetKind } from '../petState';
import { BODIES, COAT_STYLES, STEM } from './bodies';
import { dress } from './hat';
import { ball, eyesOf, groundShadow, hand as drawHand } from './shapes';

export type WorkActivity = 'read' | 'find' | 'edit' | 'term';

type Point = readonly [x: number, y: number];
type Sheet = { origin: Point; across: Point; up: Point };
type Stop = readonly [percent: number, at: Point];
type Fetch = readonly [percent: number, shift: Point, turn: number, scale: number];
type Frame = readonly [percent: number, declarations: string];

const round = (value: number): number => +value.toFixed(2);
const add = (from: Point, by: Point, times = 1): Point => [from[0] + by[0] * times, from[1] + by[1] * times];
const minus = (from: Point, by: Point): Point => add(from, by, -1);
const text = (point: Point): string => point.map(round).join(' ');
const on = (sheet: Sheet, across: number, up: number): Point => add(add(sheet.origin, sheet.across, across), sheet.up, up);
const quad = (origin: Point, a: Point, b: Point): string => `M${text(origin)}L${text(add(origin, a))}L${text(add(add(origin, a), b))}L${text(add(origin, b))}z`;
const inset = (sheet: Sheet, left: number, bottom: number, right: number, top: number): string => (
  `M${text(on(sheet, left, bottom))}L${text(on(sheet, right, bottom))}L${text(on(sheet, right, top))}L${text(on(sheet, left, top))}z`
);

const FILE: Sheet = { origin: [35, 35.8], across: [6.4, 3.5], up: [4.2, -12.4] };
const SCREEN: Sheet = { origin: [43.6, 41.6], across: [-6.4, -3.6], up: [4.4, -13.2] };
const DECK_DEPTH: Point = [-12.5, 0];
const RIGHT_PAGE: Sheet = { origin: [39.8, 37.6], across: [3.5, 2.6], up: [4.2, -11.8] };
const LEFT_PAGE: Sheet = { ...RIGHT_PAGE, across: [-5.2, -2] };

type Shoulders = { near: Point; far: Point };
const SHOULDERS = {
  work: { near: [12.5, 31], far: [30.4, 27.4] },
  workFromLow: { near: [12.5, 33.6], far: [29.6, 31.4] },
} satisfies Record<string, Shoulders>;
type WorkStance = keyof typeof SHOULDERS;
export const stanceOf = (kind: PetKind): WorkStance => (BODIES[kind].lowShoulders ? 'workFromLow' : 'work');
const shouldersOf = (kind: PetKind): Shoulders => SHOULDERS[stanceOf(kind)];
const NEAR_KEYS: Point = [34.4, 39];
const FAR_KEYS: Point = [39, 36.4];
const FAR_EDGE: Point = [44.4, 33.6];
const FILE_GRIP: Point = [35.6, 31.6];
const BOOK_GRIP: Point = [36.6, 33.8];
const LAPTOP_GRIP: Point = [32.4, 39.4];
const TUCKED: Point = [20, 34.4];
const PULLED: Point = [38.4, 28];
const PAGE_REST = BOOK_GRIP;
const LENS: Point = [4.8, -5.4];

const SWING: readonly Fetch[] = [[0, [-13, -5], -20, 0.3], [14, [-13, -6], -20, 0.3], [30, [-5, -10], -6, 0.6], [46, [2.5, -10], 9, 0.92], [62, [1.8, -5.5], 5, 1], [76, [0, 0], 0, 1], [84, [0, -0.9], 0, 1], [92, [0, 0], 0, 1]];
const STOW: readonly Fetch[] = [[0, [0, 0], 0, 1], [24, [0, 0], 0, 1], [34, [0.6, -2.5], 3, 1], [56, [2.5, -10], 9, 0.9], [76, [-6, -10], -8, 0.55], [100, [-13, -5], -20, 0.3]];
const SWING_FILE: readonly Fetch[] = [[0, [-13, -2], -20, 0.3], [10, [-13, -2], -20, 0.3], [23, [-4, -6], -6, 0.6], [34, [2.5, -6], 8, 0.92], [45, [1.6, -3], 4, 1], [55, [0, 0], 0, 1], [60, [0, -0.8], 0, 1], [66, [0, 0], 0, 1], [100, [0, 0], 0, 1]];
const STOW_FILE: readonly Fetch[] = [[0, [0, 0], 0, 1], [18, [0, 0], 0, 1], [34, [0, 0], 0, 1], [46, [1.6, -3], 4, 1], [62, [2.5, -6], 8, 0.9], [80, [-5, -6], -8, 0.55], [100, [-13, -2], -20, 0.3]];

const angleOf = (shoulder: Point, hand: Point): number => Math.atan2(hand[1] - shoulder[1], hand[0] - shoulder[0]) * 180 / Math.PI;
const unwind = (angle: number, last: number | undefined): number => (last === undefined ? angle : angle + 360 * Math.round((last - angle) / 360));
const limbAt = (shoulder: Point, hand: Point, angle = angleOf(shoulder, hand)): string => (
  `translate(${round(shoulder[0])}px,${round(shoulder[1])}px) rotate(${round(angle)}deg) scaleX(${Math.max(0.02, Math.hypot(...minus(hand, shoulder)) / 10).toFixed(3)})`
);
const pawAt = (hand: Point): string => `translate(${round(hand[0])}px,${round(hand[1])}px)`;
const keyframes = (name: string, frames: readonly Frame[]): string => `@keyframes ${name}{${frames.map(([percent, declarations]) => `${round(percent)}%{${declarations}}`).join('')}}`;
const moved = (transform: string): string => `transform:${transform}`;
const shift = (x: number, y: number): string => moved(`translate(${x}px,${y}px)`);
const turn = (degrees: number): string => moved(`rotate(${degrees}deg)`);
const steps = (count: number): number[] => Array.from({ length: count + 1 }, (_, index) => index);
const smooth = (amount: number): number => amount * amount * (3 - 2 * amount);

const FINE_PERCENT = 3;
const splitsOf = (percent: number): number => Math.max(1, Math.round(percent / FINE_PERCENT));

const armFrames = (name: string, shoulder: Point, stops: readonly Stop[], fromWhereItIs = false): string => {
  const fine: Stop[] = stops.flatMap(([percent, at], index): Stop[] => {
    const next = stops[index + 1];
    if (!next) return [[percent, at]];
    const splits = splitsOf(next[0] - percent);
    return steps(splits - 1).map((step): Stop => [percent + (next[0] - percent) * step / splits, add(at, minus(next[1], at), step / splits)]);
  });
  let last: number | undefined;
  const angles = fine.map(([, hand]) => (last = unwind(angleOf(shoulder, hand), last)));
  const frame = (transform: (hand: Point, index: number) => string): Frame[] => fine.map(([percent, hand], index): Frame => (
    [percent, moved(fromWhereItIs && percent < stops[1][0] ? `var(--f${index})` : transform(hand, index))]
  ));
  return keyframes(`${name}-l`, frame((hand, index) => limbAt(shoulder, hand, angles[index]))) + keyframes(`${name}-p`, frame(pawAt));
};

const carry = (grip: Point, fetch: readonly Fetch[]): Stop[] => fetch.map(([percent, by]) => [percent, add(grip, by)]);
const carried = ([percent, by, degrees, scale]: Fetch): Frame => [percent, moved(`translate(${by[0]}px,${by[1]}px) rotate(${degrees}deg) scale(${scale})`)];
const tippedUp = ([percent, by, degrees, scale]: Fetch): Fetch => [percent, by, by[1] < -3 ? degrees - 38 : degrees, scale];
const AT_REST: Frame = [100, 'transform:none'];

const tapping = (key: Point, odd: 0 | 1): Stop[] => [
  ...steps(14).map((step): Stop => [step * 4, add(key, [0, step < 14 && step % 2 === odd ? -2 : 0])]),
  [61, add(key, [0, odd ? 0 : -2.4])], [64, key], [100, key],
];
const isEditing = (percent: number): boolean => percent < 33 || (percent > 47 && percent < 74);
const hammering = (key: Point, odd: 0 | 1): Stop[] => [
  ...steps(33).map((step): Stop => [step * 3, add(key, [0, isEditing(step * 3) && step % 2 === odd ? -3 : 0])]),
  [100, key],
];

const PAGE_TURN = [60, 76] as const;
const turnedAt = (amount: number): number => PAGE_TURN[0] + (PAGE_TURN[1] - PAGE_TURN[0]) * amount;
const TURN_STEPS = steps(20).map((step) => step / 20);
const leafAcross = (amount: number): Point => {
  const angle = Math.PI * amount;
  const open = (1 + Math.cos(angle)) / 2;
  return add(add([RIGHT_PAGE.across[0] * open, RIGHT_PAGE.across[1] * open], LEFT_PAGE.across, 1 - open), [-3.6, 0.6], Math.sin(angle));
};
const shear = (from: Pick<Sheet, 'across' | 'up'>, to: Pick<Sheet, 'across' | 'up'>): readonly [number, number, number, number] => {
  const [dx, dy] = from.across;
  const [ux, uy] = from.up;
  const area = dx * uy - dy * ux;
  return [
    (to.across[0] * uy - to.up[0] * dy) / area, (to.across[1] * uy - to.up[1] * dy) / area,
    (to.up[0] * dx - to.across[0] * ux) / area, (to.up[1] * dx - to.across[1] * ux) / area,
  ];
};
const matrix = (values: readonly number[]): string => moved(`matrix(${values.map((value) => value.toFixed(4)).join()},0,0)`);
const leafTurned = (amount: number): string => matrix(shear(RIGHT_PAGE, { across: leafAcross(amount), up: RIGHT_PAGE.up }));
const pinch = (amount: number): Point => add(add(RIGHT_PAGE.origin, leafAcross(smooth(amount)), 0.45), RIGHT_PAGE.up, 0.08);
const turningPages: readonly Stop[] = [
  [0, PAGE_REST], [50, PAGE_REST], [58, pinch(0)], ...TURN_STEPS.map((amount): Stop => [turnedAt(amount), pinch(amount)]), [84, PAGE_REST], [100, PAGE_REST],
];

const glassOver = (across: number, up: number): Point => minus(on(FILE, across, up), LENS);
const GLASS_START = glassOver(0.2, 0.8);
const lookingOver: readonly Stop[] = [
  [0, GLASS_START], [18, glassOver(0.75, 0.8)], [26, glassOver(0.2, 0.55)], [37, glassOver(0.64, 0.55)], [52, glassOver(0.6, 0.53)],
  [60, glassOver(0.2, 0.28)], [72, glassOver(0.42, 0.28)], [90, glassOver(0.4, 0.3)], [100, GLASS_START],
];

const lidShear = (degrees: number): readonly [number, number, number, number] => {
  const angle = degrees * Math.PI / 180;
  return shear(SCREEN, {
    across: SCREEN.across,
    up: [-12.5 * Math.cos(angle) + 4.8 * Math.max(0, Math.sin(angle - 0.35)), -13.2 * Math.sin(angle) * (degrees > 90 ? 1 : 0.98)],
  });
};
const lidFrames = (name: string, from: number, to: number): string => {
  const frames = steps(24).map((step) => ({ percent: step / 0.24, lid: lidShear(from + (to - from) * smooth(step / 24)) }));
  return keyframes(name, frames.map(({ percent, lid }): Frame => [percent, matrix(lid)]))
    + keyframes(`${name}S`, frames.map(({ percent, lid }): Frame => [percent, `visibility:${lid[0] * lid[3] - lid[1] * lid[2] > 0 ? 'visible' : 'hidden'}`]));
};

const appearances = new Set<number>();
const reveal = (cls: string, percent?: number): string => {
  if (percent === undefined) return `class="${cls}"`;
  const name = Math.round(percent * 10);
  appearances.add(name);
  return `class="${cls} on" style="--an:at${name}"`;
};
const bar = (sheet: Sheet, from: number, to: number, row: number, height: number, cls: string, percent?: number): string => (
  `<path ${reveal(cls, percent)} d="${inset(sheet, from, row - height / 2, to, row + height / 2)}"/>`
);

const COLUMNS = 14;
const columnAt = (column: number): number => 0.93 - 0.86 * column / COLUMNS;
const block = (column: number, length: number, row: number, height: number, cls: string, percent?: number): string => (
  bar(SCREEN, columnAt(column), columnAt(column + length), row, height, cls, percent)
);
const words = (line: string, row: number, height: number, cls: string, appearsAt?: (index: number, count: number) => number): string => (
  [...line.matchAll(/#+/g)].map((word, index, all) => block(word.index, word[0].length, row, height, cls, appearsAt?.(index, all.length))).join('')
);

const TERMINAL_TEXT = (() => {
  const command = '# #### ## ###';
  let typed = 0;
  const letters = [...command].map((letter, column) => {
    if (letter !== '#') return '';
    if (column === 0) return block(0, 1.04, 0.82, 0.1, 'go');
    typed += 1;
    return block(column, 1.04, 0.82, 0.1, 'go', 4 + (typed - 1) * 5.6);
  });
  const output = ([['######## ##', 0.65, 65], ['#### #####', 0.48, 71], ['## ###### ###', 0.31, 77]] as const)
    .map(([line, row, percent]) => words(line, row, 0.1, 'dim', () => percent));
  return [...letters, ...output].join('');
})();

const ROW_PITCH = 0.135;
type SourceLine = { line: string; removedAt?: number; added?: readonly [from: number, to: number] };
const SOURCE: readonly SourceLine[] = [
  { line: '### #####' }, { line: '  #### ##' }, { line: '  ## ######', removedAt: 3 }, { line: '  ## ####', added: [8, 18] },
  { line: '  ##### ###', added: [21, 32] }, { line: '  ### ##' }, { line: '####' }, { line: '## ######' },
  { line: '  #### ####', removedAt: 49 }, { line: '  ### ###', removedAt: 52 }, { line: '  ###### ##', added: [56, 72] }, { line: '  ## ###' },
];
const EDITOR_TEXT = steps(19).map((index) => {
  const { line, removedAt, added } = SOURCE[index % SOURCE.length];
  const row = 0.86 - index * ROW_PITCH;
  const height = 0.078;
  const unchanged = added ? '' : words(line, row, height, 'txt');
  const band = (cls: string, percent: number) => block(-2, COLUMNS + 4, row, ROW_PITCH + 0.004, cls, percent);
  if (index >= SOURCE.length) return unchanged;
  if (removedAt !== undefined) return unchanged + band('delB', removedAt) + words(line, row, height, 'delT', () => removedAt);
  if (added) return band('insB', added[0]) + words(line, row, height, 'insT', (word, count) => added[0] + (added[1] - added[0]) * (word + 1) / (count + 1));
  return unchanged;
}).join('');
const scrolled = (rows: number): string => shift(round(SCREEN.up[0] * rows * ROW_PITCH), round(SCREEN.up[1] * rows * ROW_PITCH));

const page = (sheet: Sheet): string => `<path class="leafp" d="${inset(sheet, 0.02, 0.05, 0.92, 0.95)}"/>${([[0.86, 0.8], [0.8, 0.66], [0.86, 0.52], [0.7, 0.38], [0.84, 0.24]] as const)
  .map(([end, row]) => bar(sheet, sheet === LEFT_PAGE ? 1.02 - end : 0.14, sheet === LEFT_PAGE ? 0.82 : end - 0.06, row, 0.06, 'print')).join('')}`;
const BOOK = `<path class="solid cover" d="${quad(LEFT_PAGE.origin, LEFT_PAGE.across, LEFT_PAGE.up)}"/><path class="solid cover" d="${quad(RIGHT_PAGE.origin, RIGHT_PAGE.across, RIGHT_PAGE.up)}"/>${page(LEFT_PAGE)}${page(RIGHT_PAGE)}<g class="leaf">${page(RIGHT_PAGE)}</g>`;
const match = (from: number, to: number, row: number, percent: number): string => `<g class="text">${bar(FILE, from - 0.04, to + 0.04, row, 0.15, 'hit', percent)}</g>`;
const SEARCHED_FILE = `<path class="solid paper file" d="${quad(FILE.origin, FILE.across, FILE.up)}"/><path class="fold" d="M${text(on(FILE, 1.06, 0.78))}L${text(on(FILE, 0.72, 0.78))}L${text(on(FILE, 0.72, 1.05))}z"/>${match(0.5, 0.78, 0.55, 37)}${match(0.28, 0.56, 0.28, 72)}${([[0.12, 0.34, 0.8], [0.42, 0.62, 0.8], [0.12, 0.42, 0.55], [0.5, 0.78, 0.55], [0.12, 0.2, 0.28], [0.28, 0.56, 0.28], [0.64, 0.86, 0.28]] as const)
  .map(([from, to, row]) => bar(FILE, from, to, row, 0.075, 'print')).join('')}`;
const GLASS = `<g class="tool"><path class="grip" d="M0 0L${LENS[0] * 0.5} ${LENS[1] * 0.5}"/><ellipse class="glass" cx="${LENS[0]}" cy="${LENS[1]}" rx="2.6" ry="3.4" transform="rotate(14 ${LENS[0]} ${LENS[1]})"/><path class="glint" d="M${LENS[0] - 1.7} ${LENS[1] - 0.3}a1.8 1.8 0 0 1 1.4-1.5"/></g>`;
const SCREENS = { term: TERMINAL_TEXT, edit: `<g class="scroll">${EDITOR_TEXT}</g>` };
type LaptopActivity = keyof typeof SCREENS;
const windowOf = (activity: LaptopActivity): string => `<g class="window">${SCREENS[activity]}</g>`;
const laptop = (activity: LaptopActivity): string => `<path class="solid deck" d="${quad(SCREEN.origin, DECK_DEPTH, SCREEN.across)}"/><g class="open"><path class="solid shell" d="${quad(SCREEN.origin, SCREEN.across, SCREEN.up)}"/><path class="screen" d="${inset(SCREEN, 0.06, 0.08, 0.94, 0.94)}"/><g class="text" clip-path="url(#scr)">${windowOf(activity)}</g></g>`;

type Take = readonly [fetch: string, work: string, stow: string];
type Work = {
  prop: string; tool: string; grip: Point; nearHand: Point; farHand: Point; farBehindProp: boolean;
  near: Take; far: Take; carried: readonly [string, string]; front: readonly [string, string];
  lean: string; look: string; gaze: Point; takeOut: number; putAway: number; nearStowsTo: Point; farStowsTo?: Point;
};
type WorkByActivity = { readonly [Activity in WorkActivity]: Work };
const WORK: WorkByActivity = {
  read: {
    prop: BOOK, tool: '', grip: BOOK_GRIP, nearHand: PAGE_REST, farHand: FAR_EDGE, farBehindProp: true,
    near: ['fetchR', 'read', 'stowW'], far: ['fetchH', 'holdH', 'stowH'], carried: ['swingW', 'stowProp'], front: ['toFront', 'toBack'],
    lean: 'leanR', look: 'lookR', gaze: [0.9, 0.7], takeOut: 0.95, putAway: 0.8, nearStowsTo: BOOK_GRIP,
  },
  find: {
    prop: SEARCHED_FILE, tool: GLASS, grip: FILE_GRIP, nearHand: GLASS_START, farHand: FAR_EDGE, farBehindProp: true,
    near: ['getGlass', 'find', 'putN'], far: ['getF', 'holdH', 'putF'], carried: ['swingP', 'stowP'], front: ['toFrontP', 'toBackP'],
    lean: 'leanS', look: 'lookS', gaze: [0.9, 0.7], takeOut: 1.3, putAway: 1.1, nearStowsTo: PULLED, farStowsTo: FILE_GRIP,
  },
  term: {
    prop: laptop('term'), tool: '', grip: LAPTOP_GRIP, nearHand: NEAR_KEYS, farHand: FAR_KEYS, farBehindProp: false,
    near: ['fetchT', 'typeN', 'stowT'], far: ['fetchF', 'typeF', 'stowF'], carried: ['swingT', 'stowLaptop'], front: ['toFront', 'toBack'],
    lean: 'leanT', look: 'lookT', gaze: [1.6, 1.2], takeOut: 0.95, putAway: 0.8, nearStowsTo: LAPTOP_GRIP,
  },
  edit: {
    prop: laptop('edit'), tool: '', grip: LAPTOP_GRIP, nearHand: NEAR_KEYS, farHand: FAR_KEYS, farBehindProp: false,
    near: ['fetchT', 'hamN', 'stowT'], far: ['fetchF', 'hamF', 'stowF'], carried: ['swingT', 'stowLaptop'], front: ['toFront', 'toBack'],
    lean: 'leanE', look: 'lookT', gaze: [1.6, 1.2], takeOut: 0.95, putAway: 0.8, nearStowsTo: LAPTOP_GRIP,
  },
};

const armFrameSet = ({ near, far }: Shoulders): string => [
  armFrames('fetchT', near, [...carry(LAPTOP_GRIP, SWING), [100, NEAR_KEYS]]),
  armFrames('fetchR', near, [...carry(BOOK_GRIP, SWING), [100, PAGE_REST]]),
  armFrames('fetchF', far, [[0, far], [78, far], [100, FAR_KEYS]]),
  armFrames('fetchH', far, [[0, far], [70, far], [92, FAR_EDGE], [100, FAR_EDGE]]),
  armFrames('holdH', far, [[0, FAR_EDGE], [100, FAR_EDGE]]),
  armFrames('getF', far, [...carry(FILE_GRIP, SWING_FILE).slice(0, -1), [82, FAR_EDGE], [100, FAR_EDGE]]),
  armFrames('getGlass', near, [[0, TUCKED], [44, TUCKED], [58, [36, 26.5]], [68, PULLED], [84, add(GLASS_START, [0.3, 0.9])], [92, add(GLASS_START, [0, -0.4])], [100, GLASS_START]]),
  armFrames('stowW', near, carry(BOOK_GRIP, STOW), true),
  armFrames('stowT', near, carry(LAPTOP_GRIP, STOW), true),
  armFrames('stowF', far, [[0, FAR_KEYS], [18, far], [100, far]], true),
  armFrames('stowH', far, [[0, FAR_EDGE], [18, far], [100, far]], true),
  armFrames('putF', far, [[0, FAR_EDGE], ...carry(FILE_GRIP, STOW_FILE).slice(1)], true),
  armFrames('putN', near, [[0, PULLED], [24, PULLED], [46, TUCKED], [100, TUCKED]], true),
  armFrames('typeN', near, tapping(NEAR_KEYS, 1)),
  armFrames('typeF', far, tapping(FAR_KEYS, 0)),
  armFrames('hamN', near, hammering(NEAR_KEYS, 1)),
  armFrames('hamF', far, hammering(FAR_KEYS, 0)),
  armFrames('read', near, turningPages),
  armFrames('find', near, lookingOver),
].join('');

const propFrameSet = (): string => [
  keyframes('swingW', [...SWING.map(carried), AT_REST]),
  keyframes('stowProp', STOW.map(carried)),
  keyframes('swingT', [...SWING.map(tippedUp).map(carried), AT_REST]),
  keyframes('stowLaptop', STOW.map(tippedUp).map(carried)),
  keyframes('swingP', SWING_FILE.map(carried)),
  keyframes('stowP', STOW_FILE.map(carried)),
  keyframes('leaf', [[0, leafTurned(0)], ...TURN_STEPS.map((amount): Frame => [turnedAt(amount), leafTurned(smooth(amount))]), [100, leafTurned(1)]]),
  lidFrames('open', 3, 92),
  lidFrames('shut', 92, 3),
  keyframes('scroll', [[0, scrolled(0)], [35, scrolled(0)], [45, scrolled(5)], [76, scrolled(5)], [90, scrolled(12)], [100, scrolled(12)]]),
  ...[...appearances].map((name) => keyframes(`at${name}`, [[0, 'opacity:0'], [name / 10, 'opacity:1'], [97, 'opacity:1'], [100, 'opacity:0']])),
].join('');

const bodyFrameSet = (): string => [
  keyframes('lookT', [[0, shift(1.6, 1.2)], [26, shift(1.6, 1.2)], [30, shift(1.8, 0)], [38, shift(1.8, 0)], [42, shift(1.6, 1.2)], [58, shift(1.6, 1.2)], [63, shift(1.4, -0.3)], [78, shift(1.9, 0.2)], [94, shift(1.4, 0.4)], [100, shift(1.6, 1.2)]]),
  keyframes('lookR', [...[0, 1, 2].flatMap((row): Frame[] => [[row * 18, shift(0.3, 0.7 + row * 0.4)], [row * 18 + 15, shift(1.9, 0.8 + row * 0.4)]]), [60, shift(1.9, 1)], [76, shift(0.3, 0.6)], [100, shift(0.3, 0.7)]]),
  keyframes('lookS', [[0, shift(0.4, 0.4)], [18, shift(1.9, 0.5)], [26, shift(0.4, 1)], [37, shift(1.6, 1.1)], [52, shift(1.6, 1.1)], [60, shift(0.4, 1.6)], [72, shift(1.1, 1.7)], [90, shift(1.1, 1.7)], [100, shift(0.4, 0.4)]]),
  keyframes('leanT', [[0, turn(3)], [56, turn(3.6)], [61, turn(5)], [67, turn(1.5)], [94, turn(1.5)], [100, turn(3)]]),
  keyframes('leanE', [...steps(32).map((step): Frame => [step * 3, turn(isEditing(step * 3) ? (step % 2 ? 5.4 : 4.2) : 2.4)]), [100, turn(4.2)]]),
  keyframes('leanR', [[0, turn(2)], [52, turn(2.6)], [62, turn(4)], [80, turn(1.4)], [100, turn(2)]]),
  keyframes('leanS', [[0, turn(3)], [34, turn(3.4)], [39, turn(6)], [52, turn(5.4)], [60, turn(3.4)], [69, turn(3.6)], [74, turn(6)], [90, turn(5.4)], [100, turn(3)]]),
  keyframes('leanOut', [[0, turn(0)], [16, turn(-6)], [46, turn(-3)], [78, turn(5.5)], [100, turn(3)]]),
  keyframes('leanIn', [[0, moved('var(--from)')], [26, turn(4.5)], [58, turn(-3)], [80, turn(-6)], [100, turn(0)]]),
].join('');

const activityStyles = (activity: WorkActivity, work: Work): string => {
  const when = `[data-s=${activity}]`;
  const out = `${work.takeOut}s linear both`;
  const away = `${work.putAway}s linear both`;
  const phases = (selector: string, fetch: string, busy: string, stow: string) => (
    `${when} ${selector}{animation:${fetch} ${out}}.held${when} ${selector}{animation:${busy}}.in${when} ${selector}{animation:${stow} ${away}}`
  );
  const looped = (name: string) => `${name} var(--w) linear infinite`;
  const arm = (side: string, take: Take) => ([['limb', 'l'], ['paw', 'p']] as const)
    .map(([part, suffix]) => phases(`.${side} .${part}`, `${take[0]}-${suffix}`, looped(`${take[1]}-${suffix}`), `${take[2]}-${suffix}`)).join('');
  return arm('near', work.near) + arm('far', work.far)
    + phases('.lean', 'leanOut', looped(work.lean), 'leanIn')
    + phases('.prop', work.carried[0], 'none', work.carried[1])
    + phases('.front', work.front[0], 'none', work.front[1])
    + `${when} .eyes{${shift(...work.gaze)}}.held${when} .eyes{animation:${work.look} var(--w) ease-in-out infinite}`;
};

export const buildWorkStyles = (stance: WorkStance): string => `${COAT_STYLES}
.v{--b:var(--r1);--line:color-mix(in srgb,var(--b) 45%,#17151a);--shell:color-mix(in srgb,var(--info) 30%,#9aa1ad)}
.p{fill:var(--b)}.p.c2{fill:var(--n2)}.tl{fill:none;stroke:var(--b);stroke-width:3.4;stroke-linecap:round}.slim{stroke-width:2.6}
.ln{fill:none;stroke:var(--e);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.shade{fill:none;stroke:var(--e);stroke-width:3;opacity:.3}
.jump,.lean{transform-origin:20px 41px}.top{transform-origin:20px var(--ty)}.tail{transform-origin:12px 32px}.lid{transform-origin:20px var(--ey)}
.jump{animation:breathe 2.4s ease-in-out var(--d) infinite}.fl .jump{animation-name:float}.lid{animation:blink 5.2s linear var(--d) infinite}.top{animation:sway 3.2s ease-in-out var(--d) infinite}.tail{animation:swish 2.8s ease-in-out var(--d) infinite}
.wing{opacity:0}:is(.face,.hammer){transform:translateX(var(--turn)) scaleX(var(--narrow,.84));transform-origin:20px 20px;transition:transform .4s cubic-bezier(.23,1,.32,1)}.side{transform:translateX(var(--side));transition:transform .4s cubic-bezier(.23,1,.32,1)}.in :is(.face,.side,.hammer){transform:none}
.ck{fill:#e0526a;opacity:.32}.ck2{opacity:0;transition:opacity .3s}.in .ck2{opacity:.32}
.limb{stroke:var(--b);stroke-width:3.8;stroke-linecap:butt;fill:none}.paw{fill:var(--b)}.arm{--b:var(--arm)}.far{--b:color-mix(in srgb,var(--arm) 76%,#17151a)}
.fin{fill:var(--b);stroke:none}.front .limb{stroke:url(#sleeve)}.front .fin{fill:url(#sleeve);stroke:none}
.hand .fingers{fill:none;stroke:var(--line);stroke-width:.6;stroke-linecap:round}.defs{position:absolute;width:0;height:0}
.solid{stroke-width:1.8;stroke-linejoin:round}.shell{fill:var(--shell);stroke:var(--shell)}.deck{fill:color-mix(in srgb,var(--shell) 78%,#22242c);stroke:color-mix(in srgb,var(--shell) 78%,#22242c)}.screen{fill:#1d2029;stroke:#1d2029;stroke-width:.8;stroke-linejoin:round}
.paper{fill:#fbf7ee;stroke-linejoin:round}.file{stroke:#b9ae9b;stroke-width:1}.cover{fill:#a4586f;stroke:#a4586f}.leafp{fill:#fbf7ee;stroke:#cfc5b2;stroke-width:.4;stroke-linejoin:round}.print{fill:#77727c}.fold{fill:#cdc6b8}.hit{fill:#f5c542}
.txt{fill:#767d8f}.go{fill:#8fd460}.dim{fill:#9aa1b0}.delB{fill:#a5343f}.insB{fill:#3a7d34}.delT{fill:#ffb0b3}.insT{fill:#c4f5a8}
.grip{stroke:#8a5a35;stroke-width:2;stroke-linecap:round}.glass{fill:color-mix(in srgb,var(--info) 22%,transparent);stroke:#5b6472;stroke-width:1.3}.glint{fill:none;stroke:#fff;stroke-width:.8;stroke-linecap:round}
.v:not(.held) .text{visibility:hidden}.held .on{animation:var(--an) var(--w) step-end infinite}.held .scroll{animation:scroll var(--w) ease-in-out infinite}.held .back{visibility:hidden}
.bkS,.bkF{transition:opacity .2s}.bkF,.in .bkS{opacity:0}.in .bkF{opacity:1}
.leaf{transform-origin:${RIGHT_PAGE.origin.map((value) => `${value}px`).join(' ')}}.held .leaf{animation:leaf var(--w) step-end infinite}
.open{transform-origin:${SCREEN.origin.map((value) => `${value}px`).join(' ')};${matrix(lidShear(92))};animation:open .3s step-end .65s both}.in .open{animation:shut .18s step-end both}.held .open{animation:none}
.screen{animation:openS .3s step-end .65s both}.in .screen{animation:shutS .18s step-end both}.held .screen{animation:none}
${(['read', 'find', 'term', 'edit'] as const).map((activity) => activityStyles(activity, WORK[activity])).join('\n')}
@keyframes toFront{0%,38%{opacity:0}50%,100%{opacity:1}}@keyframes toBack{0%,54%{opacity:1}64%,100%{opacity:0}}@keyframes toFrontP{0%,58%{opacity:0}68%,100%{opacity:1}}@keyframes toBackP{0%,20%{opacity:1}30%,100%{opacity:0}}
@keyframes breathe{50%{transform:scale(1.015,.972)}}@keyframes float{50%{transform:translateY(-2px)}}@keyframes blink{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}@keyframes sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}@keyframes swish{0%,100%{transform:none}50%{transform:rotate(var(--swing,-14deg))}}
${armFrameSet(SHOULDERS[stance])}${propFrameSet()}${bodyFrameSet()}
@media(prefers-reduced-motion:reduce){.v *{animation:none!important;transition:none!important}}`;

const DEFINITIONS = `<svg class="defs" aria-hidden="true"><defs><clipPath id="stem"><path d="${STEM}"/></clipPath><clipPath id="scr"><path d="${inset(SCREEN, 0.04, 0.06, 0.96, 0.96)}"/></clipPath></defs></svg>`;

const SLEEVE = '<linearGradient id="sleeve" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="10" y2="0"><stop offset=".04" style="stop-color:var(--arm);stop-opacity:0"/><stop offset=".45" style="stop-color:var(--arm)"/></linearGradient>';

const LIMBS = {
  hands: 'class="limb" d="M0 0C2.4 3.4 6.4 2.6 10 0"',
  fins: 'class="limb fin" d="M0-2C4-3.4 9.4-3 11.5-1Q12.1-.2 11.3.5C9 2.2 4 2.5 0 2A1.2 2 0 0 1 0-2z"',
  balls: 'class="limb"',
};
const gripOf = (arms: keyof typeof LIMBS, armAngle: number): string => {
  if (arms === 'balls') return ball(3);
  return arms === 'hands' ? drawHand(`rotate(${round(armAngle + 90)}) scale(.84)`) : '';
};
const armFrom = (shoulders: Shoulders, arms: keyof typeof LIMBS) => (side: 'near' | 'far', hand: Point, tool = ''): string => (
  `<g class="arm ${side}"><path ${LIMBS[arms]} style="${moved(limbAt(shoulders[side], hand))}"/><g class="paw" style="${moved(pawAt(hand))}">${tool}${gripOf(arms, angleOf(shoulders[side], hand))}</g></g>`
);

export const drawWork = (kind: PetKind, activity: WorkActivity, hasHat: boolean): string => {
  const body = BODIES[kind];
  const dressed = dress(kind, hasHat);
  const work = WORK[activity];
  const y = body.eyeY;
  const cheekY = body.cheekY ?? y + 4.6;
  const [cheekX, farCheekX] = body.cheekX ?? (body.smallEyes ? [10, 30] : [9.8, 30.2]);
  const arm = armFrom(shouldersOf(kind), body.arms ?? 'hands');
  const farArm = arm('far', work.farHand);
  return `${DEFINITIONS}<div class="v${body.floats ? ' fl' : ''}" data-s="${activity}"><svg viewBox="0 0 40 44" aria-hidden="true" style="--ey:${y}px;--ty:${body.topY ?? 12}px;--turn:${body.turn ?? 5}px;--side:${body.sideShift ?? 1}px${body.narrow ? `;--narrow:${body.narrow}` : ''}${body.armColor ? `;--arm:${body.armColor}` : ''}"><defs>${SLEEVE}${body.defs ?? ''}</defs>${groundShadow(body)}<g class="lift">
${work.farBehindProp ? farArm : ''}<g class="prop" style="transform-origin:${work.grip[0]}px ${work.grip[1]}px">${work.prop}</g>${work.farBehindProp ? '' : farArm}
<g class="back">${arm('near', work.nearHand, work.tool)}</g>
<g class="lean"><g class="jump">${dressed.behind}${dressed.tail}${dressed.outline}<g class="side">${dressed.marks}</g><g class="face">${dressed.faceMarks}<ellipse class="ck" cx="${cheekX}" cy="${cheekY}" rx="2.3" ry="1.5"/>${body.smallEyes ? '' : `<ellipse class="ck ck2" cx="${farCheekX - 1}" cy="${cheekY}" rx="1.8" ry="1.5"/>`}
<g class="eyes"><g class="lid">${eyesOf(body)}</g></g>
${body.nose ?? ''}${body.mouthY ? `<path class="ln" d="M17.6 ${body.mouthY}q1.2 1.5 2.4 0q1.2 1.5 2.4 0"/>` : ''}</g>${dressed.poking}${dressed.pokingMarks}${dressed.hat}</g></g>
<g class="front">${arm('near', work.nearHand, work.tool)}</g></g></svg></div>`;
};

export const isOnLaptop = (activity: string): activity is LaptopActivity => activity in SCREENS;
const isOnPaper = (activity: string): activity is 'read' | 'find' => activity === 'read' || activity === 'find';

export const keepsProp = (from: string, to: string): boolean => (
  (isOnLaptop(from) && isOnLaptop(to)) || (isOnPaper(from) && isOnPaper(to))
);

const PAPER_SWAPS_MS = 320;
const EASE = 'cubic-bezier(.23,1,.32,1)';
const fadeOut = (element: Element, keyframes: Keyframe[]): void => {
  element.animate(keyframes, { duration: PAPER_SWAPS_MS, easing: EASE, fill: 'forwards' });
  afterDelay(PAPER_SWAPS_MS, () => element.remove());
};

export const switchPaper = (pose: HTMLElement, activity: 'read' | 'find', instantly: boolean): void => {
  const work = WORK[activity];
  const prop = pose.querySelector<SVGElement>('.prop');
  if (!prop) throw new Error('A paper pose needs a prop');
  const hands = [...pose.querySelectorAll<SVGElement>('.arm.near :is(.limb,.paw)')].map((part) => ({ part, was: new DOMMatrix(getComputedStyle(part).transform) }));
  const oldPaper = [...prop.children];
  const oldTools = [...pose.querySelectorAll('.arm.near .tool')];
  pose.dataset.s = activity;
  prop.style.transformOrigin = `${work.grip[0]}px ${work.grip[1]}px`;
  prop.insertAdjacentHTML('beforeend', work.prop);
  const newTools = work.tool ? [...pose.querySelectorAll('.arm.near .paw')].map((paw) => {
    paw.insertAdjacentHTML('afterbegin', work.tool);
    return paw.firstElementChild;
  }) : [];
  if (instantly) {
    for (const element of [...oldPaper, ...oldTools]) element.remove();
    return;
  }
  for (const element of oldPaper) fadeOut(element, [{ opacity: 1 }, { opacity: 0 }]);
  for (const tool of oldTools) fadeOut(tool, [{ transform: 'none' }, { transform: 'scale(0)' }]);
  for (const element of [...prop.children].slice(oldPaper.length)) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: PAPER_SWAPS_MS, easing: EASE });
  for (const tool of newTools) tool?.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: PAPER_SWAPS_MS, easing: EASE, delay: PAPER_SWAPS_MS / 2, fill: 'backwards' });
  for (const { part, was } of hands) {
    const gap = new DOMMatrix(getComputedStyle(part).transform).inverse().multiply(was);
    part.animate([{ transform: gap.toString() }, { transform: 'none' }], { duration: PAPER_SWAPS_MS * 1.5, easing: EASE, composite: 'add' });
  }
};

const WINDOW_SLIDES_MS = 420;
const slideWindow = (window: Element, from: Point, to: Point): void => {
  window.animate([{ transform: pawAt(from) }, { transform: pawAt(to) }], { duration: WINDOW_SLIDES_MS, easing: 'cubic-bezier(.77,0,.175,1)', fill: 'both' });
};

export const switchWindow = (pose: HTMLElement, activity: LaptopActivity, instantly: boolean): void => {
  const screen = pose.querySelector<SVGElement>('.prop .text');
  if (!screen) throw new Error('A laptop needs a screen');
  const closing = [...screen.children];
  pose.dataset.s = activity;
  screen.insertAdjacentHTML('beforeend', windowOf(activity));
  if (instantly || !screen.lastElementChild) {
    for (const window of closing) window.remove();
    return;
  }
  const nextTo = SCREEN.across;
  slideWindow(screen.lastElementChild, minus([0, 0], nextTo), [0, 0]);
  for (const window of closing) slideWindow(window, [0, 0], nextTo);
  afterDelay(WINDOW_SLIDES_MS, () => {
    for (const window of closing) window.remove();
  });
};

const FIRST_STOW_STOP = { near: 24, far: 18 };

export const putWorkAway = (pose: HTMLElement, activity: WorkActivity, kind: PetKind): number => {
  const work = WORK[activity];
  const shoulders = shouldersOf(kind);
  const lean = pose.querySelector<SVGElement>('.lean');
  const arms = [...pose.querySelectorAll<SVGElement>('.arm')].flatMap((element) => {
    const limb = element.querySelector<SVGElement>('.limb');
    const paw = element.querySelector<SVGElement>('.paw');
    if (!limb || !paw) return [];
    const { e, f } = new DOMMatrix(getComputedStyle(paw).transform);
    const hand: Point = [e, f];
    return [{ limb, paw, hand, side: element.classList.contains('far') ? 'far' as const : 'near' as const }];
  });
  if (lean) lean.style.setProperty('--from', getComputedStyle(lean).transform);
  for (const { limb, paw, hand, side } of arms) {
    const shoulder = shoulders[side];
    const goal = side === 'far' ? work.farStowsTo ?? shoulder : work.nearStowsTo;
    const splits = splitsOf(FIRST_STOW_STOP[side]);
    let last = angleOf(shoulder, goal);
    for (let index = splits - 1; index >= 0; index -= 1) {
      const at = add(hand, minus(goal, hand), index / splits);
      last = unwind(angleOf(shoulder, at), last);
      limb.style.setProperty(`--f${index}`, limbAt(shoulder, at, last));
      paw.style.setProperty(`--f${index}`, pawAt(at));
    }
  }
  pose.classList.remove('held');
  pose.classList.add('in');
  return work.putAway * 1000;
};
