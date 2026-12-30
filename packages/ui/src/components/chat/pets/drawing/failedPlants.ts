import { cheeks, crossedEye, drawPuff, drooping, feet, path, puffs, set, tongueOut, turnedAbout, type Ending, type EndingView, type Find } from './failedParts';
import { clamp, lerp, ramp } from './motion';
import { BONSAI, CACTUS, MONSTERA_LEAVES, MONSTERA_MASK, MONSTERA_POT, SNAKE_BLADE, SNAKE_BLADES, SNAKE_POT, SUCCULENT_PETALS, SUCCULENT_POT, type NewPlant } from './plants';
import { stroke, top } from './shapes';

type FaceAt = { eyeY: number; eyes: readonly [number, number]; cheekY: number; cheekX: readonly [number, number]; mouthY: number };
const faceOf = ({ eyeY, eyes, cheekY, cheekX, mouthY }: FaceAt): string => (
  cheeks(cheekY, 14, cheekX) + eyes.map((x) => `<g transform="translate(${x} ${eyeY}) scale(.86) translate(${-x} ${-eyeY})">${crossedEye(x, eyeY, 14)}</g>`).join('') + tongueOut(mouthY, 14)
);
const POT_SITS_LOWER = 3.6;
const potted = (foliage: string, pot: string, at: FaceAt): string => `<g class="mv"><g class="ft">${feet('p c4')}</g><g class="bd">${foliage}${pot}${faceOf(at)}</g></g>`;
const sitDown = (find: Find, view: EndingView): number => {
  const down = POT_SITS_LOWER * view.ended * (1 - view.held);
  set([...find('.ft'), ...find('.bd')], 'transform', `translate(0 ${down.toFixed(2)})`);
  drooping(find, view);
  return down;
};

const LEAF_BASES = [[17.5, 20], [22.5, 20], [20, 20]] as const;
const LEAF_DROOPS = [-78, 74, 112] as const;
const BLADE_LEANS = [-16, 20, -10, 12] as const;
const BLADE_FOLDS = [-118, 112, -138, 134] as const;
const PETALS_KEPT = 2;
const PETAL_LANDS = [[8, -84], [-2, 72], [6, -98], [44, -82], [33, 80], [45, -97], [32, 86], [9, -72], [-3, 94], [43, -76], [31, 96], [44, -92]] as const;
const LEAF_LANDS = [-3, 1.5, 5, 0, 8, 3, 33, 37, 42, 35, 39.5, 31, 44, 6] as const;
const LEAF_STARTS = [[8, 9], [14, 8], [12, 11], [17, 5], [22, 5], [26, 6], [21, 7], [29, 12], [33, 12], [25, 13]] as const;
const petalAngle = (petal: string): number => Number(/rotate\((-?[\d.]+)\)/.exec(petal)?.[1]);
const PETAL_ANGLES = SUCCULENT_PETALS.map(petalAngle);

export const PLANT_ENDINGS = {
  cactus: {
    grip: 10, duration: 0.95, busyFor: 2.8, gravity: 1, squash: 1,
    drawing: `<g class="mv"><g class="ft">${feet('p c4')}</g><g class="bd"><g class="la">${path(CACTUS.leftArm)}</g><g class="ra">${path(CACTUS.rightArm)}</g>${path('M9.5 19V30.5c0 4.5 3.5 7 10.5 7s10.5-2.5 10.5-7V19q-10.5-3-21 0z')}${stroke('M14.6 21v13M25.4 21v13', 's4', 1, 'opacity=".55"')}<g class="up">${path('M20 7c6.5 0 10.5 4 10.5 10V25.5q-10.5 5.5-21 0V17C9.5 11 13.5 7 20 7z')}${stroke('M14.6 11.5v14.5M25.4 11.5v14.5', 's4', 1, 'opacity=".55"')}${top(CACTUS.flower)}${faceOf({ eyeY: 19, eyes: [16, 24], cheekY: 22.6, cheekX: [12.7, 27.3], mouthY: 24 })}</g></g></g>`,
    show: (find, view) => {
      const { ended, held, tilt, loose } = view;
      const flop = ended + 0.1 * Math.sin(ended * Math.PI);
      sitDown(find, view);
      set(find('.up'), 'transform', `${turnedAbout(98 * flop - 22 * held + loose, 25, 24)} translate(20 24) scale(${lerp(1, 0.86, ended).toFixed(3)} 1) translate(-20 -24)`);
      set(find('.la'), 'transform', turnedAbout(-128 * ended - tilt * held + loose, 9, 25));
      set(find('.ra'), 'transform', turnedAbout(118 * ended - tilt * held + loose, 31, 24));
    },
  },
  monstera: {
    grip: 20, duration: 1.1, busyFor: 2.8, gravity: 1, squash: 1,
    drawing: `<defs>${MONSTERA_MASK}</defs>${potted(MONSTERA_LEAVES.map((leaf) => `<g class="lf">${leaf}</g>`).join(''), MONSTERA_POT, { eyeY: 28.2, eyes: [15.4, 24.6], cheekY: 31.2, cheekX: [11.8, 28.2], mouthY: 32.8 })}`,
    show: (find, view) => {
      sitDown(find, view);
      find('.lf').forEach((leaf, index) => {
        const [x, y] = LEAF_BASES[index];
        const drop = ramp(view.elapsed, index * 0.12, 0.8 + index * 0.12);
        leaf.setAttribute('transform', turnedAbout(LEAF_DROOPS[index] * drop - view.tilt * view.held + view.loose, x, y));
      });
    },
  },
  snakePlant: {
    grip: 20, duration: 1.1, busyFor: 2.8, gravity: 1, squash: 1,
    drawing: `<defs><clipPath id="low"><path d="M-6-13H6V2H-6z"/></clipPath><clipPath id="high"><path d="M-6-27H6V-12.6H-6z"/></clipPath></defs>${potted(SNAKE_BLADES.map(([x, turn, scale]) => `<g class="bl"><g transform="translate(${x} 27) rotate(${turn}) scale(${scale})"><g clip-path="url(#low)">${SNAKE_BLADE}</g><g class="tp"><g clip-path="url(#high)">${SNAKE_BLADE}</g></g></g></g>`).join(''), SNAKE_POT, { eyeY: 27.6, eyes: [15.4, 24.6], cheekY: 30.6, cheekX: [12, 28], mouthY: 32.4 })}`,
    show: (find, view) => {
      sitDown(find, view);
      find('.bl').forEach((blade, index) => blade.setAttribute('transform', turnedAbout(BLADE_LEANS[index] * view.ended, SNAKE_BLADES[index][0], 27)));
      find('.tp').forEach((tip, index) => {
        const fold = ramp(view.elapsed, index * 0.1, 0.7 + index * 0.1);
        tip.setAttribute('transform', turnedAbout(BLADE_FOLDS[index] * fold * (1 - 0.12 * view.held) - view.tilt * view.held + view.loose, 0, -12.8));
      });
    },
  },
  succulent: {
    grip: 20, duration: 0.8, busyFor: 3.4, gravity: 1, squash: 1,
    drawing: `<g class="petals">${SUCCULENT_PETALS.slice(0, -PETALS_KEPT).map((petal) => `<g class="pt">${petal}</g>`).join('')}</g>${potted(SUCCULENT_PETALS.slice(-PETALS_KEPT).map((petal) => `<g class="kept">${petal}</g>`).join(''), SUCCULENT_POT, { eyeY: 28.4, eyes: [15.6, 24.4], cheekY: 31.4, cheekX: [12.6, 27.4], mouthY: 33 })}`,
    show: (find, view) => {
      const { elapsed, height, ended } = view;
      sitDown(find, view);
      set(find('.kept'), 'transform', `translate(0 ${(-1.5 * ended).toFixed(2)})`);
      find('.pt').forEach((petal, index) => {
        const order = (index * 5) % PETAL_LANDS.length;
        const fall = clamp((elapsed - 0.2 - order * 0.14) / 0.75, 0, 1);
        const [x, lies] = PETAL_LANDS[index];
        const y = lerp(22 + height * (1 - fall), 40, fall * fall) - 5 * Math.sin(Math.PI * fall);
        petal.setAttribute('transform', `translate(${(lerp(20, x, fall) - 20).toFixed(2)} ${(y - 22).toFixed(2)}) ${turnedAbout((lies - PETAL_ANGLES[index]) * fall, 20, 22)}`);
      });
    },
  },
  bonsai: {
    grip: 23, duration: 1, busyFor: 3.6, gravity: 1, squash: 1,
    drawing: `${potted(`${BONSAI.trunk}<g class="br">${BONSAI.branch}<g class="pad" data-x="28.6" data-y="13.4">${BONSAI.pads[2]}</g></g><g class="pad" data-x="15" data-y="9">${BONSAI.pads[0]}</g><g class="pad" data-x="19" data-y="16">${BONSAI.pads[1]}</g>`, BONSAI.pot, { eyeY: 29.6, eyes: [14.6, 25.4], cheekY: 31.4, cheekX: [9.8, 30.2], mouthY: 33.6 })}<g class="smoke leaves">${puffs(LEAF_LANDS.length)}</g>`,
    show: (find, view) => {
      const { elapsed, height, tilt, held, loose } = view;
      const snap = ramp(elapsed, 0.35, 0.75);
      const bare = ramp(elapsed, 0.1, 2.6);
      sitDown(find, view);
      set(find('.br'), 'transform', turnedAbout(54 * snap + 12 * Math.exp(-Math.max(0, elapsed - 0.75) * 4) * Math.sin(elapsed * 14) * snap - tilt * held + loose, 22, 16));
      for (const pad of find('.pad')) {
        const size = lerp(1, 0.5, bare).toFixed(3);
        pad.setAttribute('transform', `translate(${pad.dataset.x} ${pad.dataset.y}) scale(${size}) translate(${-Number(pad.dataset.x)} ${-Number(pad.dataset.y)})`);
      }
      find('.puff').forEach((leaf, index) => {
        const [x, y] = LEAF_STARTS[index % LEAF_STARTS.length];
        const fall = clamp((elapsed - 0.15 - index * 0.13) / 1.5, 0, 1);
        const sway = Math.sin(fall * 9 + index) * 3 * (1 - fall);
        drawPuff(leaf, fall > 0 ? 1 : 0, lerp(x, LEAF_LANDS[index], fall) + sway, lerp(y + height, 40.6, fall), 1.1 + (index % 3) * 0.2);
      });
    },
  },
} satisfies Record<NewPlant, Ending>;
