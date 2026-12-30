import { box, detail, feet, path, stroke, top, type Body, type Coats } from './shapes';

export type NewPlant = 'cactus' | 'monstera' | 'snakePlant' | 'succulent' | 'bonsai';

export const CACTUS = {
  body: 'M20 7c6.5 0 10.5 4 10.5 10v13.5c0 4.5-3.5 7-10.5 7s-10.5-2.5-10.5-7V17C9.5 11 13.5 7 20 7z',
  leftArm: 'M9.6 27H6.8a3.3 3.3 0 0 1-3.3-3.3v-6a2.2 2.2 0 0 1 4.4 0v4.9h1.7z',
  rightArm: 'M30.4 23h1.7v-6.5a2.2 2.2 0 0 1 4.4 0v3.2a4.4 4.4 0 0 1-4.4 4.4h-1.7z',
  ribs: 'M14.6 11.5v22.5M25.4 11.5v22.5',
  spines: 'M12.2 15l-1.2-.8M12.4 30l-1.2.6M27.8 15l1.2-.8M27.6 30l1.2.6M20 10.4V9.2',
  flower: [[0, -2.4], [2.3, -0.7], [1.4, 2], [-1.4, 2], [-2.3, -0.7]].map(([x, y]) => `<circle class="p c2" cx="${20 + x}" cy="${6.4 + y}" r="1.7"/>`).join('') + '<circle class="mk pollen" cx="20" cy="6.4" r="1.2"/>',
};

const MONSTERA_LEAF = 'M0 0C-7-1-10.5-8-7.5-13.2-5.4-16.8-1.6-16.8 0-14.6 1.6-16.8 5.4-16.8 7.5-13.2 10.5-8 7-1 0 0z';
const LEAF_SLITS = 'M-.8-3.6L-9-4.8M-.8-7.6L-10.4-10M-.8-11.2L-7.6-15.6M.8-3.6L9-4.8M.8-7.6L10.4-10M.8-11.2L7.6-15.6';
export const MONSTERA_MASK = `<mask id="slits" maskUnits="userSpaceOnUse" x="-12" y="-18" width="24" height="20"><path d="${MONSTERA_LEAF}" fill="#fff"/><path d="${LEAF_SLITS}" stroke="#000" stroke-width="1.5" stroke-linecap="round"/></mask>`;
const monsteraLeaf = (x: number, y: number, turn: number, scale: number): string => (
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})"><g class="slit" mask="url(#slits)">${path(MONSTERA_LEAF, 'c2')}</g>${stroke('M0-.5V-13.5', 's3', 1)}</g>`
);
const stem = (d: string): string => `<path class="tl c2" style="stroke-width:1.6" d="${d}"/>`;
export const MONSTERA_LEAVES = [
  stem('M17.5 20Q14.5 16.5 11.8 15.6') + monsteraLeaf(11.6, 16.6, -40, 0.72),
  stem('M22.5 20Q25.5 16.5 28.2 15.6') + monsteraLeaf(28.4, 16.6, 40, 0.72),
  stem('M20 20V14') + monsteraLeaf(20, 15, 0, 0.88),
] as const;
export const MONSTERA_POT = path('M8.2 22h23.6l-2.4 13.2c-.3 1.8-1.8 2.8-3.6 2.8H14.2c-1.8 0-3.3-1-3.6-2.8z') + box(6.6, 18.6, 26.8, 5, 2, 'p c4');

const BLADE = 'M0 0C-3.4-6-3.6-16.5 0-25 3.6-16.5 3.4-6 0 0z';
const BLADE_BANDS = 'M-1.8-5.5q1 .8 1.8 0t1.8 0M-2.2-10q1.1.8 2.2 0t2.2 0M-2.1-14.5q1 .8 2.1 0t2.1 0M-1.6-19q.8.7 1.6 0t1.6 0';
export const SNAKE_BLADE = path(BLADE, 'c2') + stroke(BLADE, 's3', 0.9) + stroke(BLADE_BANDS, 's5', 0.8);
export const SNAKE_BLADES = [[14.2, -14, 0.84], [25.8, 13, 0.88], [17.8, -5, 1.02], [22.2, 5, 0.95]] as const;
export const SNAKE_POT = path('M8.6 20h22.8v13.6c0 2.5-2 4.2-4.5 4.2H13.1c-2.5 0-4.5-1.7-4.5-4.2z') + stroke('M9 23.4h22', 's4', 1.2);

const petalOf = (color: 'c2' | 'c3') => (scale: number) => (turn: number): string => (
  `<g transform="translate(20 22) rotate(${turn}) scale(${scale})">${path('M0 0C-2.6-3-3-8.4 0-12.4 3-8.4 2.6-3 0 0z', color)}${detail('M-1.1-10.2Q0-12.4 0-12.4 0-12.4 1.1-10.2Q0-10.8-1.1-10.2z', 'f5')}</g>`
);
export const SUCCULENT_PETALS = [
  ...[-78, -52, -26, 0, 26, 52, 78].map(petalOf('c2')(1.05)),
  ...[-60, -30, 0, 30, 60].map(petalOf('c3')(0.78)),
  ...[-22, 22].map(petalOf('c3')(0.5)),
];
export const SUCCULENT_POT = path('M9.4 21.5h21.2l-1.9 12.6c-.4 2.3-2 3.6-4.3 3.6h-8.8c-2.3 0-3.9-1.3-4.3-3.6z') + box(8, 20, 24, 4.4, 1.8, 'p c4');

const pad = (x: number, y: number, rx: number, ry: number): string => (
  `<ellipse class="p c2" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/><ellipse class="mk f3" cx="${x - rx * 0.25}" cy="${y - ry * 0.35}" rx="${rx * 0.55}" ry="${ry * 0.45}"/>`
);
export const BONSAI = {
  trunk: path('M18.4 23.5C17.4 20 20.6 18.2 19.8 15.2 19 12.2 15.4 12 14.2 9l2-.6c.9 2.4 4.9 2.6 5.8 5.8.9 3.2-1.6 5.6-.6 9.3z', 'c5'),
  branch: '<path class="tl c5" style="stroke-width:1.7" d="M21.4 16.2Q25 14.2 28.6 13.4"/>',
  pads: [pad(11.4, 9.4, 7.2, 3.6), pad(21.6, 5.6, 6.4, 3.3), pad(29.4, 12.4, 6.4, 3.3)],
  pot: box(3.4, 22.6, 33.2, 3.6, 1.6, 'p c4') + path('M5.2 25.6h29.6l-1.9 9.4c-.3 1.6-1.5 2.6-3.1 2.6H10.2c-1.6 0-2.8-1-3.1-2.6z'),
} as const;

export const PLANT_COATS = {
  cactus: [['#5f9e57', '#f08fb0', '', '#3f7a3c'], ['#7fa59a', '#ffd86a', '', '#557d72'], ['#8fb04a', '#ff7a5a', '', '#6a8a2c']],
  monstera: [['#c96f48', '#3f8f4a', '#82c98a', '#ad5733'], ['#ecebe6', '#4f9d55', '#a6dca9', '#d4d1c8'], ['#4f7fb2', '#2f7a3e', '#6fb47a', '#3c6a9a']],
  snakePlant: [['#ebe4d4', '#3e7a40', '#d8ca4c', '#d2c8b2', '#2c5c30'], ['#4c5056', '#4a8a4c', '#e3da7a', '#3a3d42', '#2f6332'], ['#c96f48', '#6e8f7b', '#d8e6da', '#ad5733', '#4f6e5c']],
  succulent: [['#d49a45', '#86b9a8', '#acd5c6', '#b47f2e', '#e08aa0'], ['#c96f48', '#a993c8', '#c9b8e2', '#ad5733', '#7e5ea8'], ['#4c5056', '#6aa866', '#94c98d', '#3a3d42', '#d9624a']],
  bonsai: [['#3d5f8a', '#4f8f45', '#7cba69', '#2f4b70', '#6b4a32'], ['#8a5a3e', '#f2a9c0', '#fbd3e0', '#6f4630', '#5a3e2a'], ['#e7dfcf', '#d2553a', '#f08a5a', '#cfc4ae', '#5e4330']],
} satisfies Record<NewPlant, Coats>;


export const PLANT_BODIES = {
  cactus: {
    topY: 8,
    outline: `${feet('c4')}${top(path(CACTUS.leftArm, 'wing l') + path(CACTUS.rightArm, 'wing r'), 24)}${path(CACTUS.body)}${stroke(CACTUS.ribs, 's4', 1, 'opacity=".55"')}${stroke(CACTUS.spines, 'white', 0.9, 'opacity=".7"')}${top(CACTUS.flower)}`,
    eyeRadius: 2.1,
    eyeY: 20,
    eyeX: [16, 24],
    turn: 3,
    cheekY: 23.9,
    cheekX: [12.7, 27.3],
    mouthY: 25.3,
  },
  monstera: {
    topY: 20,
    lowShoulders: true,
    defs: MONSTERA_MASK,
    outline: `${feet('c4')}${top(MONSTERA_LEAVES.join(''))}${MONSTERA_POT}`,
    eyeRadius: 2.1,
    eyeY: 28.2,
    eyeX: [15.4, 24.6],
    turn: 2,
    cheekY: 31.2,
    cheekX: [11.8, 28.2],
    mouthY: 33,
  },
  snakePlant: {
    topY: 26,
    lowShoulders: true,
    outline: `${feet('c4')}${top(SNAKE_BLADES.map(([x, turn, scale]) => `<g transform="translate(${x} 27) rotate(${turn}) scale(${scale})">${SNAKE_BLADE}</g>`).join(''))}${SNAKE_POT}`,
    eyeRadius: 2.1,
    eyeY: 27.6,
    eyeX: [15.4, 24.6],
    turn: 3,
    cheekY: 30.6,
    cheekX: [12, 28],
    mouthY: 32.4,
  },
  succulent: {
    topY: 22,
    lowShoulders: true,
    outline: `${feet('c4')}${top(SUCCULENT_PETALS.join(''))}${SUCCULENT_POT}`,
    eyeRadius: 2.05,
    eyeY: 28.4,
    eyeX: [15.6, 24.4],
    turn: 2,
    cheekY: 31.4,
    cheekX: [12.6, 27.4],
    mouthY: 33.2,
  },
  bonsai: {
    topY: 23,
    lowShoulders: true,
    outline: `${feet('c4')}${top(BONSAI.trunk + BONSAI.branch + BONSAI.pads.join(''))}${BONSAI.pot}`,
    eyeRadius: 1.95,
    eyeY: 29.6,
    eyeX: [14.6, 25.4],
    turn: 3,
    cheekY: 31.4,
    cheekX: [9.8, 30.2],
    mouthY: 33.6,
  },
} satisfies Record<NewPlant, Body>;
