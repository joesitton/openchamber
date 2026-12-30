import type { PetKind } from '../petState';
import { BODIES, FRONT_CHANGES } from './bodies';
import type { Body, Point } from './shapes';

export type Arm = { d: string; hand: Point; turn: number; mirrored: boolean };
type Fin = { from: Point; bend: Point; hand: Point };
export const thumbAt = ({ turn, mirrored }: Arm): Point => {
  const side = mirrored ? 1 : -1;
  return [side * Math.cos(turn * Math.PI / 180), side * Math.sin(turn * Math.PI / 180)];
};
type Box = { left: number; right: number; top: number; bottom: number };

const SHOULDER: Point = [31, 28];
const RAISE: readonly [Point, Point] = [[6, -2.5], [7, -11]];
const HANG: readonly [Point, Point] = [[3.5, 2.5], [3, 7.6]];
const SIGN_HAND: Point = [38, 17];
const CHEEK_TO_REST = 2.4;
const CHEEK_TO_EDGE = 4.8;
const EYE_GAP = 0.6;
export const HAND_HALF = 4.3;

const tidy = (value: number): number => Number(value.toFixed(2));

const curve = ([x, y]: Point, [bend, end]: readonly [Point, Point]): Arm => {
  const hand: Point = [tidy(x + end[0]), tidy(y + end[1])];
  const turn = Math.atan2(end[1] - bend[1], end[0] - bend[0]) * 180 / Math.PI + 90;
  return { d: `M${x} ${y}Q${tidy(x + bend[0])} ${tidy(y + bend[1])} ${hand[0]} ${hand[1]}`, hand, turn, mirrored: Math.cos(turn * Math.PI / 180) < 0 };
};

const FIN_HALF = 3;
const FIN_PAST_HAND = 2;
const FIN_GRIP: Point = [-2, 0];
export const finAlong = ({ from: [x, y], bend, hand }: Fin): string => {
  const length = Math.hypot(hand[0] - x, hand[1] - y);
  const [acrossX, acrossY] = [-(hand[1] - y) / length * FIN_HALF, (hand[0] - x) / length * FIN_HALF];
  const last = Math.hypot(hand[0] - bend[0], hand[1] - bend[1]);
  const tip = [hand[0] + (hand[0] - bend[0]) / last * FIN_PAST_HAND, hand[1] + (hand[1] - bend[1]) / last * FIN_PAST_HAND].map(tidy);
  const beside = ([atX, atY]: Point, side: 1 | -1): string => `${tidy(atX + acrossX * side)} ${tidy(atY + acrossY * side)}`;
  return `M${beside([x, y], -1)}Q${beside(bend, -1)} ${tip.join(' ')}Q${beside(bend, 1)} ${beside([x, y], 1)}z`;
};

export const frontBody = (kind: PetKind): Body => ({ ...BODIES[kind], ...FRONT_CHANGES[kind] });

export const frontRig = (kind: PetKind) => {
  const body = frontBody(kind);
  const shoulder = body.shoulder ?? SHOULDER;
  const radius = body.eyeRadius ?? (body.smallEyes ? 2 : 2.4);
  const eyes = (body.eyeX ?? [14, 26]).map((x): Box => ({ left: x - radius, right: x + radius, top: body.eyeY - radius * 1.33, bottom: body.eyeY + radius * 1.33 }));
  const [, cheek] = body.cheekX ?? [9.8, 30.2];
  const reach = cheek + CHEEK_TO_EDGE;
  const beside = Math.max(cheek + CHEEK_TO_REST, eyes[1].right + HAND_HALF + EYE_GAP);
  const touch: Point = beside <= reach
    ? [tidy(beside), tidy(body.eyeY - 0.2)]
    : [tidy(cheek + CHEEK_TO_REST), tidy(eyes[1].bottom + HAND_HALF + EYE_GAP)];
  const arms = body.arms ?? 'hands';
  const [bend, end] = body.raise ?? RAISE;
  const raised = curve(shoulder, [bend, end]);
  const grip: Point = arms === 'fins' ? [raised.hand[0] + FIN_GRIP[0], raised.hand[1] + FIN_GRIP[1]] : raised.hand;
  const signShift: Point = [tidy(grip[0] - SIGN_HAND[0]), tidy(grip[1] - SIGN_HAND[1])];
  return {
    raisedFin: { from: shoulder, bend: [shoulder[0] + bend[0], shoulder[1] + bend[1]], hand: raised.hand } satisfies Fin,
    arms,
    shoulder,
    eyes,
    reach,
    raised,
    hanging: curve(shoulder, HANG),
    temple: { d: `M${shoulder[0]} ${shoulder[1]}Q${tidy(touch[0] + 4.6)} ${tidy(touch[1] + 6)} ${tidy(touch[0] + 1)} ${tidy(touch[1] + 2.6)}`, hand: touch, turn: -80, mirrored: true } satisfies Arm,
    sign: { grip, shift: signShift },
  };
};
