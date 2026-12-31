import * as THREE from 'three';
import { armTo } from './arms';
import { bake } from './bending';
import { CLIPS, FLOOR, type ModelKind, type ModelLook } from './clips';
import { beside, figure, reachOut, sizeOf, STILL } from './figure';
import { eachLeg } from './look';
import { ease, lerp } from './motion';
import { group, uncast, vec } from './parts';
import { rebend, simulateFall, type Fallen } from './topple';

const FADED = 0.5;
const fadedAt = (s: number) => ease(0.05, 0.6, s) * FADED;
const hurt = (s: number) => (s > 0.12 ? { eyes: 'cross' as const } : {});

const FOOT_Y = -15.3;
const FOOT_Z = 2.6;
const TAIL_POINTS = 12;
const falls = new Map<ModelKind, (s: number) => Fallen>();
const fallOf = (kind: ModelKind): ((s: number) => Fallen) => {
  const known = falls.get(kind);
  if (known) return known;
  const look = figure({ kind, coat: 0, hasHat: false }, 0.1, { life: STILL });
  if (!look.head) throw new Error(`${kind} has no head to fall on`);
  const hips = [vec(0, 0, 0), vec(0, 0, 0)];
  eachLeg(look.group, (leg) => hips[leg.side < 0 ? 0 : 1].copy(leg.position));
  const { tail, rear } = look;
  const fall = simulateFall({
    look, body: look.head, hips, seconds: CLIPS.failed.seconds,
    feet: hips.map((hip) => vec(hip.x, FOOT_Y, FOOT_Z)), hands: [-1, 1].map(beside(look)),
    tail: tail ? Array.from({ length: TAIL_POINTS }, (_, i) => tail.getPointAt(i / (TAIL_POINTS - 1)).add(rear.position)) : [],
  });
  falls.set(kind, fall);
  return fall;
};

const FITS_LYING = 21;
export const drawToppled = (pet: ModelLook, s: number): THREE.Group => {
  const now = fallOf(pet.kind)(s);
  const toPet = now.matrix.clone().invert();
  const look = figure(pet, 0.1, {
    mood: hurt(s), dull: fadedAt(s), life: STILL,
    legs: (leg) => {
      const foot = now.feet[leg.side < 0 ? 0 : 1].clone().applyMatrix4(toPet).sub(leg.position).normalize();
      leg.quaternion.setFromUnitVectors(vec(leg.position.x, FOOT_Y, FOOT_Z).sub(leg.position).normalize(), foot);
    },
  });
  if (look.head && look.tail) {
    const { rear } = look;
    rebend(rear, look.tail, new THREE.CatmullRomCurve3(now.tail.map((point) => point.clone().applyMatrix4(toPet).sub(rear.position))));
  }
  now.matrix.decompose(look.group.position, look.group.quaternion, look.group.scale);
  const root = group(look.group);
  root.position.x = -Math.max(0, sizeOf(pet.kind).max.y - FITS_LYING) * Math.min(1, now.tilt / (Math.PI / 2));
  reachOut(root, look, (side) => now.hands[side < 0 ? 0 : 1].clone(), {
    isWorld: true, bend: (side) => vec(side * 1.6, 1.6, 0).applyQuaternion(look.group.quaternion).lerp(vec(0, 0.8, 1.5), now.limp),
  });
  return root;
};

const STEP = 1 / 240;
const LIMP_AT = 0.3;
const TIPS_BACK = 0.32;
const HALF_WIDTH = { axolotl: 21, hammerhead: 17 };
type Swimmer = keyof typeof HALF_WIDTH;

const rollAngles = ((): number[] => {
  const angles: number[] = [];
  let [angle, speed] = [0, 0.9];
  for (let s = 0; s < 4; s += STEP) {
    angles.push(angle);
    speed += (26 * Math.sin(angle) - 6.4 * speed) * STEP;
    angle += speed * STEP;
  }
  return angles;
})();
const rollAt = (s: number): number => {
  const at = Math.max(0, s - LIMP_AT) / STEP;
  const i = Math.min(rollAngles.length - 2, Math.floor(at));
  return lerp(rollAngles[i], rollAngles[i + 1], Math.min(1, at - i));
};
const driftAt = (s: number): number => -2.4 * Math.sin(Math.PI * ease(0.15, 1.1, s)) + (s > 1.1 ? Math.sin((s - 1.1) * 3.4) * 1.3 * (1 - ease(1.3, 2.9, s)) : 0);

export const drawBellyUp = (kind: Swimmer) => (pet: ModelLook, s: number): THREE.Group => {
  const limp = ease(0.15, 0.7, s);
  const speed = (rollAt(s) - rollAt(s - 0.05)) / 0.05;
  const look = figure(pet, 0.1, {
    mood: hurt(s), dull: fadedAt(s), life: STILL,
    legs: (leg) => {
      const isFar = leg.side > 0;
      leg.rotation.set((isFar ? 0.12 : -0.12) * limp, 0, leg.side * (isFar ? 0.42 : 0.3) * ease(0.8, 1.6, s) - speed * 0.03);
    },
  });
  const { min, max } = sizeOf(kind);
  const middle = vec(0, (min.y + max.y) / 2, 0);
  const rise = (FLOOR + 5.5 + max.y - middle.y - middle.y) * ease(0.5, 1.7, s);
  const euler = new THREE.Euler();
  const place = (point: THREE.Vector3, late = 0) => {
    const at = point.clone().sub(middle);
    const out = Math.hypot(at.x, at.y * 0.4, at.z * 1.15) / 16;
    const lag = (0.055 * out ** 1.5 + late) * limp;
    at.applyEuler(euler.set(TIPS_BACK * ease(0.6, 1.5, s - lag), 0, rollAt(s - lag)));
    const sag = (0.006 * at.x * at.x + 0.006 * Math.min(0, at.z) ** 2) * limp;
    return at.add(vec(0, middle.y + rise + driftAt(s - lag * 1.6) - sag, 0));
  };
  const hangs = ease(0.45, 1, s);
  const arms = [-1, 1].map((side) => {
    const isFar = side > 0;
    const from = place(vec(look.shoulder.x * side, look.shoulder.y, look.shoulder.z));
    const center = place(middle);
    const away = from.clone().sub(center).setZ(0).normalize();
    const hanging = from.clone().addScaledVector(away, isFar ? 6.4 : 5.6).add(vec(-speed * 0.2, isFar ? -2.6 : -3.4, 3));
    const to = place(beside(look)(side), 0.07).lerp(hanging, hangs);
    const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(TIPS_BACK * ease(0.6, 1.5, s), 0, rollAt(s)));
    to.z = lerp(to.z, 1, hangs);
    const local = to.clone().sub(center).applyQuaternion(turned.clone().invert());
    const deep = Math.hypot(local.x / HALF_WIDTH[kind], local.y / ((max.y - min.y) / 2 + 2.4));
    if (deep < 1) to.lerp(local.multiply(vec(1 / deep, 1 / deep, 1)).applyQuaternion(turned).add(center), hangs);
    to.y -= (isFar ? 3.4 : 4.6) * ease(1.6, 2.4, s);
    return armTo({ look, from, to, bend: away.multiplyScalar(2.2).add(vec(0, 0.4, 1)), thumbSide: -side });
  });
  bake(look.group, (point) => place(point));
  const root = group(look.group, ...arms);
  uncast(root);
  return root;
};
