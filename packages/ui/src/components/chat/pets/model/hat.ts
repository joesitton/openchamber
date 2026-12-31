import * as THREE from 'three';
import type { ModelKind } from './clips';
import { clamp } from './motion';
import { ball, flat, group, mesh, NO_CAST, toon, vec, type Triple } from './parts';
import { turned } from './surfaces';

type Fit = { at: Triple; brim: number; crown: number; tall: number; tip?: number; hole?: number };

const HATS = {
  cat: { at: [0, 12.1, 1], brim: 9.4, crown: 6.2, tall: 8.6 },
  bunny: { at: [0, 11.9, 1.4], brim: 9.6, crown: 6, tall: 8.6 },
  chick: { at: [0, 12.4, 0.6], brim: 10.2, crown: 6.6, tall: 8.6 },
  frog: { at: [0, 10.8, -6], brim: 9, crown: 5.8, tall: 7.8, tip: -0.42 },
  penguin: { at: [0, 13.9, 0.8], brim: 11.8, crown: 7.8, tall: 8.8 },
  axolotl: { at: [0, 11, 0.8], brim: 9.6, crown: 6.6, tall: 8.4 },
  hammerhead: { at: [0, 12.2, 4], brim: 8.4, crown: 5.8, tall: 8.2 },
  alligator: { at: [0, 10, -4.6], brim: 12, crown: 7, tall: 8.4, tip: -0.42 },
  dog: { at: [0, 11.8, 0.8], brim: 11, crown: 7, tall: 8.6 },
  sprout: { at: [0, 11.8, 0], brim: 9.2, crown: 6, tall: 5.8, tip: -0.04, hole: 2.3 },
  mushroom: { at: [0.6, 21.8, 0], brim: 12.4, crown: 8.2, tall: 7.4 },
  cactus: { at: [0, 13.1, 0], brim: 11.6, crown: 7.8, tall: 8.6 },
  monstera: { at: [0, 17.4, -1], brim: 9.4, crown: 5.6, tall: 7 },
  snakePlant: { at: [0.6, 14.4, 0.6], brim: 9.6, crown: 5.8, tall: 8.4 },
  succulent: { at: [0, 14.2, 0], brim: 10.8, crown: 6.6, tall: 8 },
  bonsai: { at: [1.4, 22.6, -0.6], brim: 8.8, crown: 5.4, tall: 6.8 },
  ghost: { at: [0, 15.8, 0], brim: 13, crown: 8.8, tall: 9.6 },
  wisp: { at: [0, 8, 0], brim: 13.6, crown: 9.8, tall: 4.6 },
  droplet: { at: [0.6, 11.6, 0], brim: 10.4, crown: 6.4, tall: 12.4 },
  cloud: { at: [-4.4, 12.6, -0.6], brim: 9.4, crown: 5.8, tall: 7.4 },
} satisfies Record<ModelKind, Fit>;

const FELT = '#8a5f3c';
const BAND = '#5b3b24';

const burntHat = ({ brim, crown, tall }: Fit): THREE.Group => {
  const felt = toon(FELT, THREE.DoubleSide);
  const wall = mesh(new THREE.CylinderGeometry(crown, crown * 1.06, tall, 72, 3, true), felt);
  const char = mesh(new THREE.CylinderGeometry(crown * 1.015, crown * 1.03, 1.6, 72, 1, true), toon('#2a1b14', THREE.DoubleSide));
  char.position.y = tall / 2 - 0.4;
  const made = group(wall, char, turned([[crown, 0.9], [brim * 0.88, 0.4], [brim, 1.1], [brim, 0.5], [brim * 0.88, -0.4], [crown, -0.4]], felt, { sharp: true }).made);
  for (const part of [wall, char]) {
    const { position } = part.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const around = Math.atan2(position.getX(i), position.getZ(i));
      const ragged = Math.sin(around * 7) * 0.7 + Math.sin(around * 13 + 1) * 0.5;
      if (part === char || position.getY(i) > 0) position.setY(i, position.getY(i) + ragged);
    }
    part.position.y += tall / 2;
  }
  for (const around of [-0.9, 0.25, 1.1]) made.add(ball([0.55, 0.45, 0.4], flat('#ffa844'), vec(Math.sin(around) * crown * 1.05, tall - 0.6, Math.cos(around) * crown * 1.05), NO_CAST));
  const ribbon = mesh(new THREE.CylinderGeometry(crown * 1.04, crown * 1.09, 1.8, 72, 1, true), toon(BAND));
  ribbon.position.y = 1.4;
  made.add(ribbon);
  return made;
};

const feltHat = ({ brim, crown, tall, tip = -0.1, hole = 0 }: Fit): THREE.Group => {
  const felt = toon(FELT);
  const middle: ReadonlyArray<readonly [number, number]> = hole ? [[hole, tall - 1.6], [hole, tall - 0.6], [hole + 0.6, tall]] : [[0, tall - 0.8], [crown * 0.35, tall]];
  const ribbon = mesh(new THREE.CylinderGeometry(crown * 1.04, crown * 1.1, tall * 0.26, 48), toon(BAND));
  ribbon.position.y = tall * 0.2;
  const made = group(
    turned([...middle, [crown * 0.72, tall - 0.5], [crown * 0.86, tall * 0.6], [crown, 0], [0, -0.2]], felt).made,
    turned([[0, 0.9], [crown, 0.8], [brim * 0.8, 0.4], [brim, 1.1], [brim, 0.5], [brim * 0.8, -0.4], [0, -0.4]], felt).made,
    ribbon,
  );
  if (hole) {
    const lining = mesh(new THREE.CylinderGeometry(hole + 0.1, hole + 0.1, 0.4, 40), flat('#2f1d12'), NO_CAST);
    lining.position.y = tall - 1.6;
    made.add(lining);
  }
  made.rotation.x = tip;
  return made;
};

export class Hat extends THREE.Group {
  readonly fit: Fit & { isOpen: boolean };

  constructor(fit: Fit, isBurnt: boolean) {
    super();
    this.fit = { ...fit, isOpen: isBurnt || fit.hole !== undefined };
    this.copy(isBurnt ? burntHat(fit) : feltHat(fit));
  }
}

export const hatFor = (kind: ModelKind): Hat => {
  const fit: Fit = HATS[kind];
  const made = new Hat(fit, kind === 'wisp');
  made.position.set(...fit.at);
  return made;
};

export type Landing = { at: Triple; lean: number; letsGo: number; pop?: number; clearAfter?: number };
const HALF_GRAVITY = 95;
const HOP_S = 0.24;
export const fallingHat = (kind: ModelKind, s: number, { at, lean, letsGo, pop = 0, clearAfter = 0 }: Landing): THREE.Group => {
  const hat = hatFor(kind);
  const rest = vec(...at);
  const start = hat.position.y;
  const since = Math.max(0, s - letsGo);
  const lasts = (pop + Math.sqrt(pop * pop + 4 * HALF_GRAVITY * Math.max(0.01, start - rest.y))) / (2 * HALF_GRAVITY);
  const gone = clamp((since - clearAfter) / (lasts - clearAfter));
  const hop = Math.sin(clamp((since - lasts) / HOP_S) * Math.PI);
  hat.position.lerp(rest, gone);
  hat.position.y = (since < lasts ? start + pop * since - HALF_GRAVITY * since * since : rest.y) + hop;
  hat.rotation.z = lean * (gone - hop * 0.3);
  return hat;
};
