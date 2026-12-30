type Coat = readonly [body: string, second: string, light: string, dark: string, fifth?: string];
export type Coats = readonly [Coat, Coat, Coat];
export type Point = readonly [number, number];

export type Body = {
  floats?: boolean;
  shadow?: number;
  smallEyes?: boolean;
  lowShoulders?: boolean;
  defs?: string;
  grown?: string;
  outline: string;
  marks?: string;
  faceMarks?: string;
  nose?: string;
  openMouth?: string;
  eyes?: string;
  eyeRadius?: number;
  eyeY: number;
  eyeX?: readonly [number, number];
  calmEyes?: boolean;
  cheekY?: number;
  cheekX?: readonly [number, number];
  mouthY: number;
  tail?: string;
  arms?: 'hands' | 'fins' | 'balls';
  armColor?: string;
  shoulder?: Point;
  raise?: readonly [bend: Point, hand: Point];
  topY?: number;
  turn?: number;
  narrow?: number;
  glance?: number;
  sideShift?: number;
};

export const ROUND = 'M20 11c8.5 0 14.5 5.5 14.5 13.5S28.5 37.5 20 37.5 5.5 32.5 5.5 24.5 11.5 11 20 11z';
export const path = (d: string, extra = ''): string => `<path class="p ${extra}" d="${d}"/>`;
export const top = (content: string, originY?: number): string => `<g class="top"${originY === undefined ? '' : ` style="transform-origin:20px ${originY}px"`}>${content}</g>`;
export const tail = (content: string, x: number, y: number, swing: number): string => `<g class="tail" style="transform-origin:${x}px ${y}px;--swing:${swing}deg">${content}</g>`;
export const detail = (d: string, fill: string, extra = ''): string => `<path class="mk ${fill}" d="${d}" ${extra}/>`;
export const stroke = (d: string, color: string, width: number, extra = ''): string => `<path class="mk ${color}" stroke-width="${width}" d="${d}" ${extra}/>`;
export const oval = (x: number, y: number, rx: number, ry: number, cls: string): string => `<ellipse class="${cls}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
export const box = (x: number, y: number, width: number, height: number, rx: number, cls: string): string => `<rect class="${cls}" x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}"/>`;
const foot = (x: number, extra: string): string => `<g class="foot"><rect class="p ${extra}" x="${x}" y="33" width="5.5" height="8.5" rx="2.7"/></g>`;
export const feet = (extra = ''): string => foot(11.5, extra) + foot(23, extra);
export const eyesOf = ({ eyes, eyeRadius, smallEyes, eyeX = [14, 26], eyeY }: Body): string => {
  const radius = eyeRadius ?? (smallEyes ? 2 : 2.4);
  return eyes ?? eyeX.map((x) => `<ellipse class="sp" cx="${x}" cy="${eyeY}" rx="${radius}" ry="${radius * 1.33}"/><circle class="gl" cx="${x + 0.8}" cy="${eyeY - 1.2}" r=".85"/>`).join('');
};
export const groundShadow = ({ shadow }: Body): string => (shadow ? oval(20, 42, shadow, 1.6, 'shadow') : '');
const HAND = 'M2.7 2.9C1.7 3.7-1.5 3.7-2.3 2.7L-3.3 1.7C-4.5 1-4.4-.5-3.2-.3L-2.8-.1C-2.9-2-2.2-3.3-.4-3.5 1.6-3.7 3.1-2.6 3.1-.6 3.2.8 3.1 2.1 2.7 2.9z';
const FINGERS = 'M-.9-3.3v1.3M.9-3.4v1.4M2.3-2.8v1.1';
const FIST = 'M-3.3-1.4C-3.3-3-1.9-3.5 0-3.5S3.3-3 3.3-1.4V1.5C3.3 3.1 1.9 3.5 0 3.5S-3.3 3.1-3.3 1.5z';
const KNUCKLES = 'M3-1.2H-1.5M3.1.3H-1.5M2.9 1.8H-1.5M-1.5-2.6V2.6';
export const hand = (transform: string, { fingers = true, cast = false } = {}): string => (
  `${cast ? `<path class="cast" transform="translate(-.8 .8) ${transform}" d="${HAND}"/>` : ''}<g class="hand" transform="${transform}"><path d="${HAND}"/>${fingers ? `<path class="fingers" d="${FINGERS}"/>` : ''}</g>`
);
export const ball = (radius: number, [x, y]: Point = [0, 0], cls = 'ball'): string => `<circle class="${cls}" cx="${x}" cy="${y}" r="${radius}"/>`;
export const fist = (transform: string): string => `<g class="hand" transform="${transform}"><path d="${FIST}"/><path class="fingers" d="${KNUCKLES}"/></g>`;
export const roundMouth = (y: number, rx = 2, ry = 2.4): string => `<ellipse class="sp" cx="20" cy="${y}" rx="${rx}" ry="${ry}"/>`;
export const smile = (d: string): string => `<path class="ln mn" d="${d}"/>`;
export const clipped = (id: string, content: string): string => `<g clip-path="url(#${id})">${content}</g>`;
export const clipDefinition = (id: string, d: string): string => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
