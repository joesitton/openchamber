import { ALLIGATOR, AXOLOTL, DOG, HAMMERHEAD, PENGUIN, type NewAnimal } from './animals';
import { arms, attached, cheeks, crossedEye, drawPuff, face, feet, looseArm, looseFoot, painted, path, puffs, set, tongueOut, type Doll, type Ending } from './failedParts';
import { clipDefinition, clipped, detail, oval, ROUND, stroke } from './shapes';

const eyeBump = (x: number): string => `M${x - 4.6} 15a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0-9.2 0z`;
const spot = (x: number, y: number, radius: number, cls: string, bodyRadius = 15): string => painted(x, bodyRadius, `<circle class="${cls}" cx="${x}" cy="${y}" r="${radius}"/>`);

export const ANIMAL_DOLLS = {
  penguin: {
    grip: 8,
    hull: [[PENGUIN.body, 20]],
    drawing: [14.5, 25.5].map((x) => looseFoot(x, `<path class="l2" style="stroke-width:3" d="M${x} 36v4.4"/>${oval(x, 40.6, 4, 1.9, 'p c2')}`)).join('')
      + looseArm(31, path(PENGUIN.rightWing, 'wing'), 0.3) + looseArm(9, path(PENGUIN.leftWing, 'wing'), 0.3)
      + path(PENGUIN.body) + painted(20, 7.5, path(PENGUIN.belly, 'm3')) + cheeks(25, 13, [11.8, 28.2])
      + crossedEye(15, 20.5, 13) + crossedEye(25, 20.5, 13) + painted(20, 14.5, path(PENGUIN.beak, 'd4')),
  },
  axolotl: {
    grip: 12,
    hull: [[AXOLOTL.body, 20], ['M31.5 17L38 12.8L39.8 21.6L38 30.2L31.5 27z', 34]],
    drawing: feet() + arms + attached(6, 0, path(AXOLOTL.leftGills, 'l2 gills')) + attached(34, 0, path(AXOLOTL.rightGills, 'l2 gills'))
      + path(AXOLOTL.body) + painted(20, 12, oval(20, 32.6, 8.5, 4.4, 'm3')) + cheeks(25.6, 15.5, [9, 31])
      + crossedEye(11.8, 21.6, 15) + crossedEye(28.2, 21.6, 15) + tongueOut(26.8, 15.5),
  },
  alligator: {
    grip: 12,
    hull: [[ALLIGATOR.body, 20], [eyeBump(13.4), 13.4], [eyeBump(26.6), 26.6]],
    drawing: attached(30, 0, path('M24 32L33.5 28Q37 36 33 45Q29.5 41 24 38z')) + feet() + arms + path(ALLIGATOR.body)
      + painted(20, 12, oval(20, 34.6, 7.2, 2.6, 'm3')) + spot(18, 17.6, 0.9, 'd4', 9) + spot(22, 17.6, 0.9, 'd4', 9) + spot(20, 20, 0.9, 'd4', 12)
      + attached(13.4, 0, path(eyeBump(13.4)) + crossedEye(13.4, 15, 4.6, 13.4)) + attached(26.6, 0, path(eyeBump(26.6)) + crossedEye(26.6, 15, 4.6, 26.6))
      + cheeks(23.2, 14.5, [10, 30]) + tongueOut(28.6, 14.5),
  },
  dog: {
    grip: 11,
    hull: [[ROUND, 20]],
    drawing: attached(30, 0, '<path class="l1" style="stroke-width:3.3" d="M29 33Q34.5 37 32.5 44"/>') + feet() + arms + path(ROUND)
      + DOG.spots.map(([x, y, radius]) => spot(x, y, radius, 'f2')).join('')
      + painted(14, 12, oval(14, 16.6, 1.7, 1.1, 'f5')) + painted(26, 12, oval(26, 16.6, 1.7, 1.1, 'f5'))
      + attached(8, 3, path(DOG.leftEar, 'p c4')) + attached(32, 3, path(DOG.rightEar, 'p c4'))
      + painted(20, 13.5, oval(20, 28.2, 6.4, 4.8, 'm3')) + face(21, 14.5, 30) + painted(20, 14.8, path(DOG.nose, 'snout')),
  },
} satisfies Record<Exclude<NewAnimal, 'hammerhead'>, Doll>;

const BUBBLE_X = [15, 24, 19] as const;

export const HAMMERHEAD_ENDING: Ending = {
  grip: 18, duration: 1.1, busyFor: 5, gravity: 0.25, squash: 0,
  drawing: `<defs>${clipDefinition('hull', HAMMERHEAD.body)}</defs>${oval(20, 42, 10, 1.6, 'shadow')}<g class="mv"><g class="fish">${path(HAMMERHEAD.tailFin, 'p c4')}${path(HAMMERHEAD.topFin)}${path(HAMMERHEAD.leftFin + HAMMERHEAD.rightFin, 'c4')}${path(HAMMERHEAD.body)}${clipped('hull', detail(HAMMERHEAD.belly, 'f3'))}${path(HAMMERHEAD.bar)}${stroke(HAMMERHEAD.gillSlits, 's4', 1)}${cheeks(25.2, 14, [10.6, 29.4])}${crossedEye(6.4, 18.2, 14)}${crossedEye(33.6, 18.2, 14)}${tongueOut(29.6, 14)}</g></g><g class="smoke bubbles">${puffs(BUBBLE_X.length)}</g>`,
  show: (find, { ended, held, elapsed, height }) => {
    const settling = Math.exp(-elapsed * 0.7);
    const over = ended * (1 - held);
    set(find('.fish'), 'transform', `translate(0 ${(-4 * over + Math.sin(elapsed * 2.6) * 1.6 * settling * ended).toFixed(2)}) rotate(${(180 * over + Math.sin(elapsed * 3.1) * 9 * settling * ended).toFixed(1)} 20 23.4)`);
    find('.puff').forEach((puff, index) => {
      const age = (elapsed - 0.7 - index * 0.55) / 1.8;
      if (age <= 0 || age >= 1) puff.style.opacity = '0';
      else drawPuff(puff, 0.7 * Math.min(1, (1 - age) * 3), BUBBLE_X[index] + Math.sin(age * 7 + index) * 1.6, 12 + height - age * 20, 1 + index * 0.35);
    });
  },
};
