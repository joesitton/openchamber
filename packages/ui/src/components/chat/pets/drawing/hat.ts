import type { PetKind } from '../petState';
import { BODIES, LONG_EARS } from './bodies';
import { BOLTS } from './elementals';
import { CACTUS } from './plants';
import { path, top } from './shapes';

type Fit = { x: number; y: number; brim: number; crown: number; tall: number };
type Fits = { readonly [Kind in Exclude<PetKind, 'frog' | 'alligator'>]: Fit };

const isTippedBack = (kind: PetKind): kind is 'frog' | 'alligator' => kind === 'frog' || kind === 'alligator';

const FITS: Fits = {
  penguin: { x: 20, y: 13.4, brim: 14, crown: 9, tall: 9.5 },
  axolotl: { x: 20, y: 16, brim: 14.5, crown: 9.4, tall: 9.5 },
  hammerhead: { x: 20, y: 14.6, brim: 11.5, crown: 7.4, tall: 9 },
  dog: { x: 20, y: 14, brim: 14, crown: 8.4, tall: 9.5 },
  cactus: { x: 20, y: 13, brim: 13, crown: 8.6, tall: 8.5 },
  monstera: { x: 20, y: 7.4, brim: 9.5, crown: 6, tall: 7 },
  snakePlant: { x: 20, y: 8.4, brim: 11, crown: 6.8, tall: 8 },
  succulent: { x: 20, y: 13.2, brim: 11.5, crown: 7.2, tall: 8 },
  bonsai: { x: 21.6, y: 5.8, brim: 9, crown: 5.8, tall: 6.8 },
  droplet: { x: 20, y: 15.4, brim: 12, crown: 7.6, tall: 9 },
  cloud: { x: 19, y: 16, brim: 12, crown: 7.8, tall: 8.5 },
  pebble: { x: 20.5, y: 14.8, brim: 14, crown: 9, tall: 9.5 },
  iceCube: { x: 20, y: 14.4, brim: 16, crown: 10.4, tall: 10.5 },
  spark: { x: 20, y: 16.6, brim: 12, crown: 7.6, tall: 8.5 },
  ghost: { x: 20, y: 12.2, brim: 15.5, crown: 11, tall: 12 },
  cat: { x: 20, y: 13, brim: 16, crown: 6.8, tall: 10.5 },
  sprout: { x: 20, y: 14.2, brim: 13, crown: 8.4, tall: 9.5 },
  bunny: { x: 20, y: 13.8, brim: 14.5, crown: 7, tall: 10.5 },
  mushroom: { x: 20, y: 9.6, brim: 17.5, crown: 11.8, tall: 13 },
  chick: { x: 20, y: 11.6, brim: 12.5, crown: 8, tall: 9.5 },
  wisp: { x: 20.5, y: 14.6, brim: 13.4, crown: 8.6, tall: 7 },
};

const CROWN = '<path class="felt" d="M9.6 10.5C9.2 4 11.8-.6 15.8-.8C17.6-.9 18.5.2 20 .2S22.4-.9 24.2-.8C28.2-.6 30.8 4 30.4 10.5z"/><path class="band" d="M9.5 6.6Q20 9 30.5 6.6V10.8H9.5z"/>';
const BRIM = '<path class="felt brim" d="M4.6 11.7Q20 8.4 35.4 11.7Q20 15.4 4.6 11.7z"/>';
const BURNT_EDGE = 'M12.9 8.8L14 7.5L15.3 9L17 6.9L18.7 8.9L20.6 7.1L22.4 9.1L24.1 7L25.6 8.8L27 7.6L28.1 8.8';

const brimOf = (halfWidth: number): string => `<g transform="scale(${(halfWidth / 16.3).toFixed(3)} ${Math.min(1, halfWidth / 16.3 + 0.05).toFixed(3)}) translate(-20 -11.7)">${BRIM}</g>`;
const plainHat = ({ x, y, brim, crown, tall }: Fit): string => (
  `<g transform="translate(${x} ${y})"><g transform="scale(${(crown / 10.5).toFixed(3)} ${(tall / 12.3).toFixed(3)}) translate(-20 -11.5)">${CROWN}</g>${brimOf(brim)}</g>`
);
const burntHat = ({ x, y, brim }: Fit): string => (
  `<path class="felt" d="${BURNT_EDGE}L29 14.6H12z"/><path class="band" d="M11.95 11.2Q20.5 12.7 29.05 11.2L29 14.6H12z"/><path class="burnt" d="${BURNT_EDGE}"/>`
  + `<circle class="ember" cx="15" cy="9.3" r=".6"/><circle class="ember" cx="22.4" cy="9.4" r=".7"/><circle class="ember" cx="27.5" cy="8" r=".5"/><g transform="translate(${x} ${y})">${brimOf(brim)}</g>`
);
const TIPPED_BACK = `<g transform="translate(0 2.6) rotate(-5 20 11)"><g transform="translate(20 6.5) scale(.86 .8) translate(-20 -11.5)">${CROWN}</g><ellipse class="felt" cx="20" cy="11.5" rx="18.5" ry="8.6"/><ellipse class="band" cx="20" cy="12.3" rx="16.6" ry="7.2"/></g>`;

type Ear = { outline: string; inner: string; tilt: string };
const CAT_EARS: readonly Ear[] = [
  { outline: 'M6 19C6 13 6.7 8.5 7.5 6.2c.5-1.5 1.9-1.7 3-.6l6.5 6.4z', inner: '<path class="m3" d="M8.8 12.5L9.2 8.4L13.2 12.5z"/>', tilt: 'rotate(-9 11 14)' },
  { outline: 'M34 19c0-6-.7-10.5-1.5-12.8-.5-1.5-1.9-1.7-3-.6L23 12z', inner: '<path class="m3" d="M31.2 12.5L30.8 8.4L26.8 12.5z"/>', tilt: 'rotate(9 29 14)' },
];
const BUNNY_EARS: readonly Ear[] = [
  { outline: LONG_EARS[0], inner: '<path class="m3l" d="M12.7 5q-.3 3.5.8 7"/>', tilt: 'translate(-1.5 0) rotate(-17 13 14)' },
  { outline: LONG_EARS[1], inner: '<path class="m3l" d="M27.3 5q.3 3.5-.8 7"/>', tilt: 'translate(1.5 0) rotate(17 27 14)' },
];
const earOutlines = (ears: readonly Ear[]): string => ears.map(({ outline, tilt }) => `<g transform="${tilt}">${path(outline)}</g>`).join('');
const earInsides = (ears: readonly Ear[]): string => ears.map(({ inner, tilt }) => `<g transform="${tilt}">${inner}</g>`).join('');

const FIRE = `${path('M13 11C12.5 7.5 14.2 5.5 14.6 2.2C16.4 3.4 17.3 4.8 17.6 6.2C18.6 3.6 21.6 1 21.4-3.4C24.6-.6 25.4 2.4 25.2 5.2C26 4.4 26.5 3.6 26.6 2.4C28.4 5 28.6 8 28 11z')}<path class="m3 mk" d="M16.5 11C16.4 8.8 17.6 7.6 18 6.6C18.8 7.4 19.2 7.8 19.6 7.8C20.8 6.2 21.8 4.4 21.8 2.4C24 4.8 25 8 24.6 11z"/>`;
const FLAME_NOTCH = path('M9.6 16.5L14 11.5L18 20H9z');
const RIM_SPOTS = '<circle class="sp soft" cx="9.4" cy="15.6" r="1.9"/><circle class="sp soft" cx="19.5" cy="16.2" r="1.5"/><circle class="sp soft" cx="29.8" cy="15.4" r="2.1"/>';

type Changes = { outline?: string; marks?: string; faceMarks?: string; poking?: string; pokingMarks?: string };
type ChangesByKind = { readonly [Kind in PetKind]?: Changes };
const withoutSway = (kind: PetKind): string => BODIES[kind].outline.replaceAll('class="top"', '');

const CHANGES: ChangesByKind = {
  cactus: { poking: `<g transform="translate(0 -1.6)">${top(CACTUS.flower)}</g>` },
  monstera: { outline: withoutSway('monstera') },
  snakePlant: { outline: withoutSway('snakePlant') },
  succulent: { outline: withoutSway('succulent') },
  bonsai: { outline: withoutSway('bonsai') },
  spark: { poking: `<g class="flick" transform="translate(0 -4.2)">${path(BOLTS[0])}</g>` },
  cat: { marks: '', faceMarks: '<ellipse class="m3" cx="20" cy="27.2" rx="5" ry="3.6"/>', poking: earOutlines(CAT_EARS), pokingMarks: earInsides(CAT_EARS) },
  sprout: { poking: `<g transform="translate(0 -5.8)">${BODIES.sprout.grown ?? ''}</g>` },
  bunny: { marks: '', poking: earOutlines(BUNNY_EARS), pokingMarks: earInsides(BUNNY_EARS) },
  mushroom: { outline: withoutSway('mushroom'), marks: RIM_SPOTS },
  wisp: { outline: top(FLAME_NOTCH) + BODIES.wisp.outline, poking: top(FIRE) },
};

type Dressed = { tail: string; behind: string; outline: string; marks: string; faceMarks: string; poking: string; pokingMarks: string; hat: string };

export const dress = (kind: PetKind, hasHat: boolean): Dressed => {
  const { tail = '', grown = '', outline, marks = '', faceMarks = '' } = BODIES[kind];
  const bare = { tail, behind: '', outline: grown + outline, marks, faceMarks, poking: '', pokingMarks: '', hat: '' };
  if (!hasHat) return bare;
  if (isTippedBack(kind)) return { ...bare, behind: TIPPED_BACK };
  const fit = FITS[kind];
  const changes = CHANGES[kind];
  return {
    ...bare,
    ...changes,
    behind: `<defs><clipPath id="below"><path d="M-30 ${fit.y}H70V70H-30z"/></clipPath><clipPath id="above"><path d="M-30-30H70V${fit.y}H-30z"/></clipPath></defs>`,
    outline: `<g clip-path="url(#below)">${changes?.outline ?? outline}</g>`,
    poking: changes?.poking ? `<g clip-path="url(#above)">${changes.poking}</g>` : '',
    pokingMarks: changes?.pokingMarks ? `<g clip-path="url(#above)">${changes.pokingMarks}</g>` : '',
    hat: kind === 'wisp' ? burntHat(fit) : `<g class="${kind === 'hammerhead' ? 'hammer' : ''}">${plainHat(fit)}</g>`,
  };
};

const FALLEN: Fit = { x: 0, y: 0, brim: 9.8, crown: 6.3, tall: 7.4 };

const LANDS_AT = { x: -4, y: 40 };
const BURNT_SCALE = 0.75;
const TIPPED_WORN = { x: 20, y: 7, scale: 1.4 };

const wornPlace = (kind: PetKind) => {
  if (isTippedBack(kind)) return TIPPED_WORN;
  const { x, y, brim } = FITS[kind];
  return { x, y, scale: kind === 'wisp' ? 1 / BURNT_SCALE : brim / FALLEN.brim };
};

const wornStyle = (kind: PetKind): string => {
  const { x, y, scale } = wornPlace(kind);
  return `--hx:${(x - LANDS_AT.x).toFixed(1)}px;--hy:${(y - LANDS_AT.y).toFixed(1)}px;--hs:${scale.toFixed(3)}`;
};

export const fallenHat = (kind: PetKind): string => (
  `<g transform="translate(${LANDS_AT.x} ${LANDS_AT.y}) rotate(-12)"><g class="fallen" style="${wornStyle(kind)}">${kind === 'wisp' ? `<g transform="scale(${BURNT_SCALE}) translate(${-FITS.wisp.x} ${-FITS.wisp.y})">${burntHat(FITS.wisp)}</g>` : plainHat(FALLEN)}</g></g>`
);

export const HAT_STYLES = `
.felt{fill:#8a5f3c}.band{fill:#5b3b24}.brim{stroke:#8a5f3c;stroke-width:1.8;stroke-linejoin:round}
.burnt{fill:none;stroke:#2a1b14;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round}.ember{fill:#ffa844}
.falls .fallen{animation:hatfall .6s linear both}
@keyframes hatfall{0%{transform:rotate(12deg) translate(var(--hx),calc(var(--hy) - var(--lift,0px))) scale(var(--hs));animation-timing-function:cubic-bezier(.3,0,.8,.6)}62%{transform:none;animation-timing-function:ease-out}80%{transform:translateY(-3px) rotate(-7deg);animation-timing-function:ease-in}100%{transform:none}}
@media(prefers-reduced-motion:reduce){.fallen{animation:none!important}}`;
