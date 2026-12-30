import type { PetKind } from '../petState';
import { ANIMAL_BODIES, ANIMAL_COATS } from './animals';
import { ELEMENTAL_BODIES, ELEMENTAL_COATS } from './elementals';
import { PLANT_BODIES, PLANT_COATS } from './plants';
import { feet, path, ROUND, roundMouth, top, type Body, type Coats } from './shapes';

type CoatsByKind = { readonly [Kind in PetKind]: Coats };
export const COATS: CoatsByKind = {
  ...ANIMAL_COATS,
  ...PLANT_COATS,
  ...ELEMENTAL_COATS,
  ghost: [['#d9d6ee', '', '', ''], ['#c3e3dc', '', '', ''], ['#f0d3c6', '', '', '']],
  cat: [['#9a9da3', '', '#eceae6', '#5f6369'], ['#e09a55', '', '#fbeedd', '#b0662a'], ['#e6d3b8', '', '#fff6e8', '#8a6a52']],
  sprout: [['#d8b482', '#6cab42', '', '#a98252'], ['#d56a86', '#5b9a4a', '', '#a8455f'], ['#e08a3c', '#7dbb4a', '', '#b3621f']],
  bunny: [['#b58a64', '', '#f0b3b0', '#ecdcc6'], ['#c9c6c2', '', '#f0b3b0', '#f2f0ec'], ['#dcb183', '', '#f3bcb4', '#fbeedb']],
  mushroom: [['#f1e4cd', '#d2413a', '#fff6ea', ''], ['#eadbc4', '#a87446', '#d9b48a', ''], ['#efe6da', '#8b6bb8', '#e6dbf5', '']],
  chick: [['#f5d04f', '#eda63a', '#fdeba6', ''], ['#c99763', '#a06f42', '#ecd2ab', ''], ['#b9bec6', '#8b929d', '#e6e9ed', '']],
  frog: [['#6fb24a', '', '#d5e8a4', '#4a8531'], ['#3f8fd6', '', '#a9d3f2', '#1f4f86'], ['#e3a83a', '', '#f8e2a2', '#9c6a1c']],
  wisp: [['#ee7a2e', '', '#ffcf5a', ''], ['#4a92ea', '', '#b5e0ff', ''], ['#a567e0', '', '#e8c6ff', '']],
};

const GHOST = 'M6 20.5a14 14 0 0 1 28 0V36.5a4.667 4.3 0 0 1-9.333 0a4.667 4.3 0 0 1-9.334 0a4.667 4.3 0 0 1-9.333 0z';
export const FROG = 'M20 14c9.5 0 15.5 4.5 15.5 12S29.5 37.5 20 37.5 4.5 33.5 4.5 26 10.5 14 20 14z';
export const STEM = 'M9.9 15h20.2l.4 4c1.6 4 2.2 9 1.8 13.5-.4 3.7-3.8 5-12.3 5s-11.9-1.3-12.3-5C7.3 28 7.9 23 9.5 19z';
export const FLAME = 'M21 1.5c.5 5 4 7.5 7 11.5 3.5 4.5 6 8 6 13.5 0 8-5.5 12.5-14 12.5S6 34.5 6 26.5c0-5 2-8.5 4.8-12 .4 2 1.2 3.2 2.7 3.7C13.2 11.5 19.8 8.5 21 1.5z';
export const FLAME_CORE = 'M21.5 12c1 3.5 8.5 7 8.5 15 0 6-4 9.5-10 9.5S10 33 10 27.5c0-4 2-6 3.5-8 1 1.5 2 2 3 2 2-2 4.5-5 5-9.5z';
export const CREST = 'M18.5 13C18.3 9.5 14.8 8 15 4.3c2.3.2 3.7 1.4 4.5 3.2C20 4.5 21.8 2.3 24.8 2c.4 4.3-2.9 6-3.3 11z';
export const LEAVES = ['M20 8C20 3 24 .3 29.5.8 29.8 6 26 9 20 8z', 'M20 9.2C20 5.5 16.8 3.3 12.2 3.8 12 8 15.2 10 20 9.2z'] as const;
export const LONG_EARS = ['M12.2 16C8 9 8.2.8 12 .6s5.6 7.4 4.8 14.4z', 'M27.8 16C32 9 31.8.8 28 .6s-5.6 7.4-4.8 14.4z'] as const;

const raised = (content: string): string => `<g transform="translate(0 -1.7)">${content}</g>`;

type Bodies = { readonly [Kind in PetKind]: Body };
type BodyChanges = { readonly [Kind in PetKind]?: Partial<Body> };

export const BODIES: Bodies = {
  ...ANIMAL_BODIES,
  ...PLANT_BODIES,
  ...ELEMENTAL_BODIES,
  ghost: { floats: true, outline: path(GHOST), eyeY: 20, mouthY: 26.5 },
  cat: {
    topY: 15,
    tail: '<g class="tail"><path class="tl" d="M14 31.5Q11 33.5 8 33.5c-5.5 0-6.5-4.5-4.8-8.5"/></g>',
    outline: `${feet()}${path('M6.5 16C6.3 12 6.7 8.5 7.5 6.2c.5-1.5 1.9-1.7 3-.6l4.6 4.6q4.9-1 9.8 0l4.6-4.6c1.1-1.1 2.5-.9 3 .6.8 2.3 1.2 5.8 1 9.8q1.5 3.5 1.5 8c0 9-6 13.5-15 13.5S5 33 5 24q0-4.5 1.5-8z')}<path class="m4 mk" d="M6.2 21.5l3 .6M6 29.5l3-.6M33.8 21.5l-3 .6M34 29.5l-3-.6"/>`,
    marks: '<path class="sp soft" d="m9.3 9.4 3 3-2.6 1.8zM30.7 9.4l-3 3 2.6 1.8z"/>',
    faceMarks: '<path class="m4" d="M20 11.5v4M16.3 12v2.6M23.7 12v2.6"/><ellipse class="m3" cx="20" cy="27.2" rx="5" ry="3.6"/>',
    nose: '<path class="sp" d="M18.7 24.6h2.6L20 26z"/>',
    eyeY: 20.5,
    mouthY: 27,
  },
  sprout: {
    topY: 12,
    grown: top(`<path class="tl c2 slim" d="M20 12.5V7"/>${path(LEAVES.join(''), 'c2')}`),
    outline: `${feet()}${path(ROUND)}<path class="m4 mk" style="stroke-width:1.1" d="M10 31.5q2 1.5 4 1.5M27 15q2 .8 3 2.3M25.5 34q2.5-.6 4-2"/>`,
    eyeY: 21.5,
    mouthY: 27.4,
  },
  bunny: {
    topY: 15,
    grown: top(path(LONG_EARS.join(''))),
    outline: feet() + path(ROUND),
    marks: top('<path class="m3l" d="M12.7 5q-.3 3.5.8 7M27.3 5q.3 3.5-.8 7"/>'),
    faceMarks: '<ellipse class="d4" cx="20" cy="29" rx="6.5" ry="5"/>',
    eyeY: 21.5,
    mouthY: 27.4,
  },
  mushroom: {
    topY: 21,
    turn: 4,
    smallEyes: true,
    outline: `${feet()}${path(STEM)}<g clip-path="url(#stem)">${raised(top('<path class="shade" d="M2 21.3h36"/>'))}</g>${raised(top(path('M3 17C3 8 10.5 2.5 20 2.5S37 8 37 17c0 3-2.6 4-5 4H8c-2.4 0-5-1-5-4z', 'c2')))}`,
    marks: raised(top('<circle class="sp soft" cx="12" cy="11.5" r="3"/><circle class="sp soft" cx="22.5" cy="8" r="2.2"/><circle class="sp soft" cx="30" cy="14.5" r="2.6"/>')),
    eyeY: 24.2,
    eyeX: [13.4, 23.4],
    mouthY: 0,
  },
  chick: {
    topY: 12,
    turn: 2.6,
    grown: top(path(CREST, 'c2')),
    outline: feet('c2') + path(ROUND),
    faceMarks: '<ellipse class="m3" cx="20" cy="31.7" rx="6.8" ry="4.2"/>',
    nose: '<g class="bkS" transform="translate(-.6 -1.5)"><path class="beak" d="M17.2 24.6Q22.5 23.3 27.6 26.5Q23.5 29.5 18.2 29Q16.5 26.8 17.2 24.6z"/><path class="bill" d="M26.9 26.7Q22.5 27.5 18.6 27"/></g><g class="bkF" transform="translate(0 -1.2)"><path class="beak" d="M15.9 25.7Q20 22.6 24.1 25.7Q22.3 29.3 20 29.5Q17.7 29.3 15.9 25.7z"/><path class="bill" d="M16.7 25.9Q20 27.3 23.3 25.9"/></g>',
    eyeY: 18.2,
    eyeX: [12.8, 26.6],
    mouthY: 0,
  },
  frog: {
    topY: 20,
    turn: 3.8,
    sideShift: 2.4,
    glance: 2.4,
    outline: `${feet()}<g class="side"><circle class="p" cx="12" cy="13" r="6.5"/><circle class="p" cx="28" cy="13" r="6.5"/></g>${path(FROG)}`,
    faceMarks: '<ellipse class="m3" cx="20" cy="32.3" rx="9" ry="4.6"/><circle class="d4" cx="20" cy="17.5" r="1.3"/><circle class="d4" cx="31.8" cy="26" r="1.3"/><circle class="d4" cx="8.2" cy="27.5" r="1.3"/>',
    nose: '<path class="ln mn" d="M13 24q7 4.5 14 0"/>',
    eyeY: 13,
    eyeX: [12, 28],
    cheekY: 22.5,
    mouthY: 0,
  },
  wisp: {
    floats: true,
    topY: 24,
    turn: 4,
    outline: top(`${path(FLAME)}<path class="m3 mk" d="${FLAME_CORE}"/>`),
    eyeY: 22,
    eyeX: [13.6, 25],
    mouthY: 27.8,
  },
};

export const FRONT_CHANGES: BodyChanges = {
  mushroom: { eyeY: 25, eyeX: [14.5, 25.5], openMouth: roundMouth(31, 1.5, 1.8) },
  chick: { eyeX: [12.8, 27.2], openMouth: `<ellipse class="beak" cx="20" cy="25.4" rx="3.9" ry="3.7"/>${roundMouth(25.6, 2, 2.1)}` },
  frog: { openMouth: roundMouth(25.4, 2.4, 2.8) },
  wisp: { eyeX: [14, 26] },
};

const DRAWING_WIDTH = 40;
const DRAWING_HEIGHT = 44;
const SHOWN_BELOW_EYES = 6.5;

export const peekSink = (kind: PetKind): number => {
  const eyeY = FRONT_CHANGES[kind]?.eyeY ?? BODIES[kind].eyeY;
  return (DRAWING_HEIGHT - eyeY - SHOWN_BELOW_EYES) / DRAWING_WIDTH;
};

export const COAT_STYLES = `
:host{--warning:var(--status-warning);--success:var(--status-success);--info:var(--status-info);display:block;width:var(--size);flex:none;transition:opacity .3s}
:host([data-leaving]){clip-path:inset(-200% -200% 0)}
:host([data-fading]){opacity:0}
:host([data-paused]) *,:host([data-paused]) *::before{animation-play-state:paused!important}
.v{position:relative;--n1:var(--r1);--n2:var(--r2);--n3:var(--r3);--n4:var(--r4);--n5:var(--r5);--e:#2a201d;--arm:oklab(from var(--n1) calc(l + clamp(-.1,(.49 - l)*100,.1)) a b)}.wing.p{fill:var(--arm)}
svg{display:block;position:relative;width:var(--size);height:calc(var(--size)*1.1);overflow:visible;margin-bottom:-1px}
.sp{fill:var(--e)}.beak{fill:#eb9a3c}.bill{fill:none;stroke:#9c5a17;stroke-width:.7;stroke-linecap:round}
.c2{fill:var(--n2)}.tl.c2{fill:none;stroke:var(--n2)}.sp.soft{fill:var(--n3)}.gl{fill:#fff}
.m3{fill:var(--n3)}.m3l{fill:none;stroke:var(--n3);stroke-width:2.2;stroke-linecap:round}.m4{fill:none;stroke:var(--n4);stroke-width:1.7;stroke-linecap:round}.d4{fill:var(--n4)}
.p.c3{fill:var(--n3)}.p.c4{fill:var(--n4)}.p.c5{fill:var(--n5)}.f2{fill:var(--n2,none)}.f3{fill:var(--n3,none)}.f4{fill:var(--n4,none)}.f5{fill:var(--n5,none)}.s3,.s4,.s5,.white{fill:none;stroke-linecap:round;stroke-linejoin:round}.s3{stroke:var(--n3)}.s4{stroke:var(--n4)}.s5{stroke:var(--n5)}.white{stroke:#fff}
.flick{animation:crackle 2.6s linear var(--d) infinite}@keyframes crackle{0%,84%,90%,96%,100%{opacity:1}87%,93%{opacity:.3}}
.tl.c5{fill:none;stroke:var(--n5)}.pollen{fill:#ffe38a}.snout{fill:#231a16}.shadow{fill:color-mix(in srgb,var(--foreground) 14%,transparent)}
.lift{transform-origin:20px 20px}`;
