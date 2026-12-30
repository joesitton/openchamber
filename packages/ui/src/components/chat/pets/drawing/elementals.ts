import { box, clipDefinition, clipped, detail, feet, oval, path, stroke, top, type Body, type Coats } from './shapes';

export type NewElemental = 'droplet' | 'cloud' | 'pebble' | 'iceCube' | 'spark';

export const CLOUD = 'M10 34c-4.4 0-7-3-7-6.6 0-3.4 2.6-6 5.8-6.2C9.4 16 13.4 12.5 18.5 12.5c4 0 7.3 2.3 8.6 5.6.9-.3 1.8-.4 2.7-.4 4.7 0 7.7 3.5 7.7 7.9S34.3 34 30 34z';
export const PEBBLE = {
  body: 'M11 13.5c3-2 7.5-2.8 12-2.2 6 .8 10.5 4.2 11.5 10 1 5.5-.5 11.5-5 14.5-3.5 2.2-8 2.3-12 2.1-4.5-.3-8.5-1.7-10.6-5.4C4.5 28.5 4.6 23 5.8 19.5 6.8 16.8 8.6 15 11 13.5z',
  moss: 'M12.8 13.4q2-3.4 5-1.4 2.2-2.8 5.2-.6 2.6-.6 3.6 1.6-6.8-1-13.8.4z',
  crystals: 'M24 13.2l1.6-5 1.8 5zM27.2 13.6l2-3.6.8 4.2zM21.4 13.1l.9-3 1.2 3.1z',
  grain: ([[30, 22, 0.8], [9.5, 30, 0.7], [27.5, 33, 0.7]] as const).map(([x, y, radius]) => `<circle class="mk f4" cx="${x}" cy="${y}" r="${radius}" opacity=".6"/>`).join('') + stroke('M28.6 30.4l2.4-2.2', 's4', 1),
};
export const BOLTS = ['M19 2.5l5 7.6h-3l2.6 5.2-6.8-7.1h3z', 'M4.5 13.3l6.7 3.2-2.1 1.5 4.6 3.1-7.6-1.8 1.9-1.7z', 'M35.5 13.3l-6.7 3.2 2.1 1.5-4.6 3.1 7.6-1.8-1.9-1.7z'] as const;

export const ELEMENTAL_COATS = {
  droplet: [['#5aa9e6', '', '#cfeaff', '#2f7fc0'], ['#4fc6b9', '', '#c9f4ee', '#2a958a'], ['#8a9ef0', '', '#dde3ff', '#5a6fc8']],
  cloud: [['#eef1f6', '', '', '#c9d2de'], ['#ddd6f2', '', '', '#b2a6dc'], ['#ffdccd', '', '', '#e8ad97']],
  pebble: [['#9a958e', '#6fae4a', '', '#6f6a63'], ['#c7a57c', '#8fb04a', '', '#9c7a55'], ['#5d6470', '', '#9ad0e8', '#3f4550']],
  iceCube: [['#cfeefa', '', '', '#9fd6ec'], ['#d9e1ff', '', '', '#a9b8ee'], ['#d6f5ea', '', '', '#9edcc6']],
  spark: [['#ffd84a', '', '#fff3b0', ''], ['#7fd8ff', '', '#e0f7ff', ''], ['#c08bff', '', '#f0e0ff', '']],
} satisfies Record<NewElemental, Coats>;

export const ELEMENTAL_BODIES = {
  droplet: {
    outline: `${feet('c4')}${path('M20 4C23 10 33 18 33 26.5 33 33.5 27.5 38 20 38S7 33.5 7 26.5C7 18 17 10 20 4z')}${stroke('M12.4 25.2q.6-5 4.2-8.6', 's3', 2.2)}<circle class="mk f3" cx="12" cy="29.4" r="1.1"/>`,
    eyeRadius: 2.2,
    eyeY: 26,
    eyeX: [15, 25],
    turn: 4,
    cheekY: 29.8,
    cheekX: [11, 29],
    mouthY: 31,
  },
  cloud: {
    arms: 'balls',
    shoulder: [35, 28],
    raise: [[6, -2.5], [6.5, -11]],
    floats: true,
    shadow: 11,
    defs: clipDefinition('hull', CLOUD),
    outline: path(CLOUD) + clipped('hull', oval(20, 36.5, 19, 5.5, 'mk f4')),
    eyeRadius: 2.2,
    eyeY: 23.8,
    eyeX: [15, 25],
    cheekY: 27.4,
    cheekX: [11.2, 28.8],
    mouthY: 28.6,
  },
  pebble: {
    topY: 13,
    outline: `${feet('c4')}${path(PEBBLE.body)}${top(detail(PEBBLE.crystals, 'f3') + detail(PEBBLE.moss, 'f2'))}${PEBBLE.grain}`,
    eyeRadius: 2.2,
    eyeY: 23,
    eyeX: [14.5, 25.5],
    cheekY: 27,
    cheekX: [10.4, 29.6],
    mouthY: 28.4,
  },
  iceCube: {
    outline: `${feet('c4')}${box(6, 12, 28, 26, 6, 'p')}${detail('M9.4 12.4h21.2l-3.4 4.2H12.8z', 'gl', 'opacity=".6"')}${stroke('M9.8 20v8.5', 'white', 1.8, 'opacity=".8"')}${stroke('M30.2 31.5v2.5', 's4', 1.6)}`,
    eyeRadius: 2.2,
    eyeY: 24,
    eyeX: [14.5, 25.5],
    turn: 4,
    cheekY: 28,
    cheekX: [10.6, 29.4],
    mouthY: 29.2,
  },
  spark: {
    floats: true,
    shadow: 8,
    outline: `<g class="flick">${path(BOLTS.join(''))}</g><circle class="p" cx="20" cy="25.5" r="12.5"/><circle class="mk f3" cx="20" cy="25.5" r="8.5" opacity=".55"/>`,
    eyeRadius: 2.2,
    eyeY: 24.6,
    eyeX: [15, 25],
    turn: 3,
    cheekY: 28.4,
    cheekX: [11.4, 28.6],
    mouthY: 29.4,
  },
} satisfies Record<NewElemental, Body>;
