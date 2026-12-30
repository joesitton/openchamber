import { clipDefinition, clipped, detail, feet, oval, path, ROUND, roundMouth, smile, stroke, tail, top, type Body, type Coats } from './shapes';

export type NewAnimal = 'penguin' | 'axolotl' | 'hammerhead' | 'alligator' | 'dog';

export const PENGUIN = {
  body: 'M20 8c8.5 0 14 6.5 14 15.5S29 39.5 20 39.5 6 32.5 6 23.5 11.5 8 20 8z',
  belly: 'M20 15.5c2.6-3.2 9.2-2.8 10.3 2.6 1.4 6.5-.4 13.8-10.3 18.4-9.9-4.6-11.7-11.9-10.3-18.4 1.1-5.4 7.7-5.8 10.3-2.6z',
  beak: 'M17.3 23.8h5.4L20 27.2z',
  leftWing: 'M7.5 23Q2 28.5 3.4 34.5Q7.5 31.5 9 27.5z',
  rightWing: 'M32.5 23Q38 28.5 36.6 34.5Q32.5 31.5 31 27.5z',
};
export const AXOLOTL = {
  body: 'M20 13c9.5 0 15.5 4.5 15.5 12S29.5 37.5 20 37.5 4.5 33.5 4.5 25 10.5 13 20 13z',
  leftGills: 'M8.5 18.5l-5.5-4.5M7.5 22l-6-.4M8.5 25.5l-5.2 3.4',
  rightGills: 'M31.5 18.5l5.5-4.5M32.5 22l6-.4M31.5 25.5l5.2 3.4',
};
export const HAMMERHEAD = {
  body: 'M10.4 19.5h19.2c2.2 4.2 3.2 8.4 2.4 12-.9 4-5.4 6-12 6s-11.1-2-12-6c-.8-3.6.2-7.8 2.4-12z',
  belly: 'M4 29Q20 26 36 29V40H4z',
  bar: 'M2.5 18.2c0-2.6 2-4.2 4.6-4.2h25.8c2.6 0 4.6 1.6 4.6 4.2s-2 4.3-4.6 4.3H7.1c-2.6 0-4.6-1.7-4.6-4.3z',
  topFin: 'M15.8 15Q19 8.6 18.6 3.8Q24.4 7.6 25.6 15z',
  leftFin: 'M7.8 30Q3.4 33.6 3.8 36.6Q8 35.4 10.4 32.8z',
  rightFin: 'M32.2 30Q36.6 33.6 36.2 36.6Q32 35.4 29.6 32.8z',
  tailFin: 'M18.2 36.5l-3.6 5.2 5.4-1.6 5.4 1.6-3.6-5.2z',
  gillSlits: 'M14.5 24.2v2.6M25.5 24.2v2.6',
};
export const ALLIGATOR = {
  body: 'M20 13.5c8.5 0 14 4.5 14.5 11 .3 3.4-1 6.6-3.6 8.6Q27 37.5 20 37.5t-10.9-4.4C6.5 31.1 5.2 28 5.5 24.5 6 18 11.5 13.5 20 13.5z',
  tail: 'M14.5 30.5C9 30.8 4.6 33.4 2.2 37.4Q1.2 39.6 3.4 39.8Q9.4 40.2 15.5 37z',
  ridges: 'M10.4 31.1l1.2-2.2 1 2.1zM7.1 32.4l1.1-2.1.9 2.1zM4.5 34.6l1-1.9.7 2.1zM2.7 37l.8-1.7.6 1.9z',
  mouth: 'M10.6 28.2q9.4 3.6 18.8 0',
  teeth: 'M12.6 28.9l.9 1.6.9-1.2zM16.2 29.9l.9 1.5.9-1.4zM19.8 30.3l.9 1.5.9-1.5zM23.4 29.9l.9 1.4.9-1.5zM26.6 28.9l.8 1.2.9-1.6z',
};
export const DOG = {
  leftEar: 'M9.8 12.4Q3.2 13 3.6 22.8Q4 27.6 8 26.4Q10.4 20 12.8 14.3z',
  rightEar: 'M30.2 12.4Q36.8 13 36.4 22.8Q36 27.6 32 26.4Q29.6 20 27.2 14.3z',
  tail: 'M30 31Q36.5 28.5 36 21.5',
  nose: 'M17.5 24.8h5q0 2.7-2.5 3.1-2.5-.4-2.5-3.1z',
  spots: [[27.5, 14.5, 1.5], [10, 29, 1.3], [31, 30, 1.1], [15, 14, 0.9], [8, 20, 0.8]],
} as const;

const dot = (x: number, y: number, radius: number, cls: string): string => `<circle class="mk ${cls}" cx="${x}" cy="${y}" r="${radius}"/>`;
const flatFoot = (x: number): string => `<g class="foot">${oval(x, 40.6, 4, 1.9, 'p c2')}</g>`;
const slitEye = (x: number): string => `<circle class="f2" cx="${x}" cy="15" r="2.7"/>${oval(x, 15, 0.9, 2.2, 'sp')}`;

export const ANIMAL_COATS = {
  penguin: [['#2f3441', '#eb9a3c', '#f5f4ef', '#eb9a3c'], ['#4f78a6', '#e8a3a8', '#eef3f6', '#eb9a3c'], ['#8d9199', '#3a3f48', '#f7f7f5', '#3a3f48']],
  axolotl: [['#f4b3c2', '#e46f90', '#fbd9e1', ''], ['#7d7a5e', '#5b5940', '#a9a684', ''], ['#f1d37c', '#e39a52', '#fbeab8', '']],
  hammerhead: [['#8a9eae', '', '#eef2f5', '#62778a'], ['#a39a8a', '', '#f3efe6', '#7a705f'], ['#6f86a0', '', '#e6edf3', '#4d6380']],
  alligator: [['#6f9a4a', '#e3c24a', '#cfdc9a', '#3f5f2c'], ['#ece5d6', '#e8798d', '#fbf7ee', '#c4b398'], ['#4a5b44', '#d9b13c', '#9eac88', '#283625']],
  dog: [['#d9a35a', '', '#f6e2bf', '#b37a38'], ['#f6f4ef', '#2a2a2a', '#ffffff', '#2a2a2a'], ['#2f2b29', '', '#c98a4c', '#2f2b29', '#c98a4c']],
} satisfies Record<NewAnimal, Coats>;

export const ANIMAL_BODIES = {
  penguin: {
    arms: 'fins',
    shoulder: [31, 26],
    raise: [[6, -1], [8, -9]],
    topY: 26,
    turn: 6,
    sideShift: 5,
    defs: clipDefinition('hull', PENGUIN.body),
    outline: `${flatFoot(14.5)}${flatFoot(25.5)}${top(path(PENGUIN.leftWing, 'wing l') + path(PENGUIN.rightWing, 'wing r'))}${path(PENGUIN.body)}${clipped('hull', `<g class="side">${detail(PENGUIN.belly, 'f3')}</g>`)}`,
    nose: `<path class="d4 mn" d="${PENGUIN.beak}"/>`,
    openMouth: `<path class="d4" d="M16.9 23.4h6.2L20 30z"/>${roundMouth(25.6, 1.4, 1.5)}`,
    eyeRadius: 2.2,
    eyeY: 20.5,
    eyeX: [15, 25],
    cheekY: 25,
    cheekX: [11.8, 28.2],
    mouthY: 0,
  },
  axolotl: {
    outline: `${feet()}<g class="gill"><path class="tl c2 slim" d="${AXOLOTL.leftGills}${AXOLOTL.rightGills}"/></g>${path(AXOLOTL.body)}`,
    faceMarks: oval(20, 32.6, 8.5, 4.4, 'mk f3'),
    nose: smile('M14.6 26q5.4 3.4 10.8 0'),
    openMouth: roundMouth(27.6),
    eyeRadius: 1.9,
    eyeY: 21.6,
    eyeX: [11.8, 28.2],
    turn: 4,
    cheekY: 25.6,
    cheekX: [9, 31],
    mouthY: 0,
  },
  hammerhead: {
    floats: true,
    shadow: 10,
    defs: clipDefinition('hull', HAMMERHEAD.body),
    outline: `${tail(path(HAMMERHEAD.tailFin, 'c4'), 20, 36, 12)}${path(HAMMERHEAD.topFin)}${path(HAMMERHEAD.leftFin, 'wing l')}${path(HAMMERHEAD.rightFin, 'wing r')}${path(HAMMERHEAD.body)}${clipped('hull', detail(HAMMERHEAD.belly, 'f3'))}<g class="hammer">${path(HAMMERHEAD.bar)}</g>`,
    faceMarks: `<g class="side">${stroke(HAMMERHEAD.gillSlits, 's4', 1)}</g>`,
    nose: '<g class="side"><path class="ln mn" style="stroke-width:1.3" d="M17.4 30q2.6 1.6 5.2 0"/></g>',
    openMouth: roundMouth(30.6, 1.8, 2),
    eyeRadius: 1.9,
    eyeY: 18.2,
    eyeX: [6.4, 33.6],
    calmEyes: true,
    arms: 'fins',
    armColor: 'var(--n4)',
    shoulder: [30, 31],
    raise: [[8, 1], [11, -7]],
    turn: 0,
    narrow: 1,
    sideShift: 2,
    glance: 0.8,
    cheekY: 25.2,
    cheekX: [10.6, 29.4],
    mouthY: 0,
  },
  alligator: {
    tail: tail(path(ALLIGATOR.tail) + detail(ALLIGATOR.ridges, 'f4'), 13, 34, 7),
    outline: `${feet()}<g class="side"><circle class="p" cx="13.4" cy="15" r="4.6"/><circle class="p" cx="26.6" cy="15" r="4.6"/></g>${path(ALLIGATOR.body)}`,
    faceMarks: oval(20, 34.6, 7.2, 2.6, 'mk f3') + ([[18, 17.6, 0.9], [22, 17.6, 0.9], [20, 20, 0.9], [18.3, 25.1, 0.75], [21.7, 25.1, 0.75]] as const).map(([x, y, radius]) => dot(x, y, radius, 'f4')).join(''),
    nose: `<path class="ln mn" style="stroke-width:1.4" d="${ALLIGATOR.mouth}"/><path class="gl mn" d="${ALLIGATOR.teeth}"/>`,
    openMouth: roundMouth(29.4, 2.4, 2.4),
    eyes: slitEye(13.4) + slitEye(26.6),
    eyeY: 15,
    eyeX: [13.4, 26.6],
    turn: 3,
    sideShift: 2.2,
    glance: 2,
    cheekY: 23.2,
    cheekX: [10, 30],
    mouthY: 0,
  },
  dog: {
    topY: 13,
    turn: 2,
    tail: tail(`<path class="tl" d="${DOG.tail}"/>`, 30, 31, -14),
    outline: `${feet()}${path(ROUND)}${top(path(DOG.leftEar + DOG.rightEar, 'c4'))}`,
    marks: DOG.spots.map(([x, y, radius]) => dot(x, y, radius, 'f2')).join(''),
    faceMarks: `${oval(14, 16.6, 1.7, 1.1, 'mk f5')}${oval(26, 16.6, 1.7, 1.1, 'mk f5')}${oval(20, 28.2, 6.4, 4.8, 'mk f3')}`,
    nose: `<path class="snout" d="${DOG.nose}"/>${smile('M20 27.9v1.1M17.4 29.4q1.3 1.4 2.6 0q1.3 1.4 2.6 0')}`,
    openMouth: roundMouth(30.4, 1.9, 2),
    eyeY: 21,
    cheekY: 25.8,
    cheekX: [10.6, 29.4],
    mouthY: 0,
  },
} satisfies Record<NewAnimal, Body>;
