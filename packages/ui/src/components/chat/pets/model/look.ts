import * as THREE from 'three';
import type { Bend } from './bending';
import type { Now } from './face';
import { ball, flat, group, mesh, NO_CAST, shade, toon, tube, vec, type Color, type Part, type Solid, type Triple } from './parts';
import { blobMeshes, type Blob } from './surfaces';

export type Hand =
  | { kind: 'thumbed' }
  | { kind: 'loose' }
  | { kind: 'fin' }
  | { kind: 'paw'; pad: Color; color?: Solid; bands?: Solid }
  | { kind: 'splayed'; length: number; radius: number; tip: number; claw?: Color };

type Limbs = { arm: THREE.MeshToonMaterial; line: THREE.Color; shoulder: THREE.Vector3; hand: Hand };
type Habits = {
  reach?: number;
  glance?: number;
  bend?: number;
  hang?: number;
  raise?: THREE.Vector3;
  eyeEdge?: number;
  floats?: boolean;
};
type Headed = { head: THREE.Group; tips?: undefined; mould: Bend; rear: THREE.Object3D; root: THREE.Vector3; tail?: THREE.CatmullRomCurve3 };
type Whole = { tips: THREE.Group; head?: undefined };
export type Look = { group: THREE.Group } & Limbs & Habits & (Headed | Whole);

export type BuildPet = (coat: number, now: Now) => Look;
export const inCoats = <Coat>(coats: readonly [Coat, ...Coat[]], build: (coat: Coat, now: Now) => Look): BuildPet => (coat, now) => build(coats[coat] ?? coats[0], now);

export const upperOf = (look: Look): THREE.Group => (look.head ? look.head : look.tips);

export const standing = (tips: THREE.Group, legs: THREE.Group | null, rest: Limbs & Habits): Look => ({ group: legs ? group(tips, legs) : group(tips), tips, ...rest });

export class Leg extends THREE.Group {
  readonly side: number;
  readonly sole: Part | null;

  constructor(side: number, sole: Part | null) {
    super();
    this.side = side;
    this.sole = sole;
  }
}
export const NEAR_LEG = -1;

export const eachLeg = (root: THREE.Object3D, visit: (leg: Leg) => void): void => root.traverse((node) => {
  if (node instanceof Leg) visit(node);
});

export const hinged = (side: number, hip: THREE.Vector3, parts: THREE.Object3D[], sole: Part | null = null): Leg => {
  const inner = group(...parts);
  inner.position.copy(hip).negate();
  const leg = new Leg(side, sole);
  leg.add(inner);
  leg.position.copy(hip);
  return leg;
};

type Paws = { long?: number; claw?: Color; sole?: Solid; boot?: Solid };
export const pawFeet = (material: Solid, crease: Color, { long = 0, claw, boot, sole = boot }: Paws = {}): THREE.Group => group(...[-5.4, 5.4].map((at) => {
  const leg = mesh(new THREE.CapsuleGeometry(2.7, 4, 8, 20), material);
  leg.position.set(at, -12, 0.8);
  const paw: Blob = { at: [at, -15.3, 2.6 + long * 0.7], r: [3.4, 2.15, 4 + long] };
  const tip = 6.3 + long * 1.7;
  const toes = [-1.1, 1.1].map((side) => tube([vec(at + side, -14.5, tip - 0.15), vec(at + side * 1.05, -15.8, tip + 0.1)], 0.2, flat(crease), NO_CAST));
  const claws = claw ? [-2, 0, 2].map((side) => {
    const nail = mesh(new THREE.ConeGeometry(0.75, 1.9, 14), toon(claw));
    nail.rotation.x = Math.PI / 2 + 0.25;
    nail.position.set(at + side, -16, tip + (side ? -0.1 : 0.5));
    return nail;
  }) : [];
  return hinged(Math.sign(at), vec(at, -9.5, 0.8), [leg, blobMeshes(sole ?? material, paw), ...(boot ? [ball([2.95, 3.1, 2.95], boot, vec(at, -14.2, 0.8))] : []), ...toes, ...claws]);
}));

export const feet = (material: Solid, x = 5.4): THREE.Group => group(...[-x, x].map((at) => {
  const shin = mesh(new THREE.CylinderGeometry(2.8, 2.8, 4.5, 20, 1, true), material);
  shin.position.set(at, -12.4, 1.5);
  const sole = ball([2.8, 2.8, 2.8], material, vec(at, -14.65, 1.5));
  return hinged(Math.sign(at), vec(at, -10, 1.5), [ball([2.8, 2.8, 2.8], material, vec(at, -10.15, 1.5)), shin, sole], sole);
}));

const DARK_COAT = 0.12;
const armColor = (color: Color): THREE.Color => {
  const { l } = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 });
  return l < DARK_COAT ? new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.05) : shade(color, 0.9);
};
export const limbs = (color: Color, shoulder: Triple, hand: Hand = { kind: 'thumbed' }): Limbs => ({ arm: toon(armColor(color)), line: shade(armColor(color), 0.55), shoulder: vec(...shoulder), hand });
