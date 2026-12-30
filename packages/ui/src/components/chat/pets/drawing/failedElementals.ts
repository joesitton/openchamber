import { BOLTS, CLOUD, PEBBLE, type NewElemental } from './elementals';
import { asleep, cheeks, drawPuff, drooping, fade, feet, mix, path, puffs, scaledAbout, set, turnedAbout, type Ending } from './failedParts';
import { clamp, lerp, ramp } from './motion';
import { clipDefinition, clipped, detail, oval, stroke } from './shapes';

const DROP = 'M20 4C23 10 33 18 33 26.5C33 33.5 27.5 38 20 38C12.5 38 7 33.5 7 26.5C7 18 17 10 20 4z';
const DROP_SPILT = 'M20 32.6C29 31.6 40 35 40.5 38.6C40.8 41.2 32 41.6 20 41.6C8 41.6 -0.8 41.2 -0.5 38.6C0 35 11 31.6 20 32.6z';
const DROP_HUNG = 'M20 5C21.5 12 30 20 30 28.5C30 36 26 41 20 41C14 41 10 36 10 28.5C10 20 18.5 12 20 5z';
const SPLASH = [-17, -12, -7, -3, 4, 8, 13, 18] as const;

const CUBE = 'M12 12C17 12 23 12 28 12C31.3 12 34 14.7 34 18C34 22 34 28 34 32C34 35.3 31.3 38 28 38C23 38 17 38 12 38C8.7 38 6 35.3 6 32C6 28 6 22 6 18C6 14.7 8.7 12 12 12z';
const CUBE_MELTED = 'M14.5 26.6C17.5 25.6 22.5 25.4 25.5 26.4C28.5 27.2 30.2 29 31 31C32 33.6 33.4 35.8 34.4 38.4C35 40.5 32.5 41.2 28 41.2C23 41.2 17 41.2 12 41.2C7.5 41.2 5 40.5 5.6 38.4C6.6 35.8 8 33.6 9 31C9.8 28.6 11.5 27.4 14.5 26.6z';
const DRIP_X = [7, 32.5, 10, 30, 6.4, 33.4] as const;

const RAIN_X = [10, 18, 27, 14, 23, 31, 12, 20, 28, 16, 25, 21] as const;

const CRACK = '21 4L18.4 14L22.6 20L17.4 26.6L22 32.4L19 44';
const pebbleHalf = (cls: string, clip: string): string => (
  `<g class="${cls}">${clipped(clip, `${path(PEBBLE.body)}${detail(PEBBLE.crystals, 'f3')}${detail(PEBBLE.moss, 'f2')}${PEBBLE.grain}${clipped('hull', stroke(`M${CRACK}`, 's4 crackline', 2.4))}${cheeks(27, 14, [10.4, 29.6])}${asleep(23.4, 29, [14.5, 25.5])}`)}</g>`
);
const DUST_X = [-13, -8, -3, 3, 8, 13] as const;

export const ELEMENTAL_ENDINGS = {
  droplet: {
    grip: 6, duration: 0.5, busyFor: 2.4, gravity: 1, squash: 2.2,
    drawing: `<g class="mv"><g class="ft">${feet('p c4')}</g><path class="p body"/><g class="shine">${stroke('M12.4 25.2q.6-5 4.2-8.6', 's3', 2.2)}</g><g class="wet">${stroke('M5 37.4q3-2 7-2.4', 's3', 1.4)}</g><g class="fc">${cheeks(29.8, 14, [11, 29])}${asleep(26.4, 31.4, [15, 25])}</g></g><g class="smoke splash">${puffs(SPLASH.length)}</g>`,
    show: (find, view) => {
      const { ended, held, elapsed } = view;
      const spilt = ended * (1 - held);
      set(find('.body'), 'd', mix(mix(DROP, DROP_SPILT, ended), DROP_HUNG, held));
      set(find('.fc'), 'transform', scaledAbout(20, 28.6, 1 - 0.3 * held * ended, 1 - 0.46 * spilt, 9 * spilt + 2 * held * ended));
      fade(find('.ft'), 1 - ended);
      fade(find('.shine'), 1 - spilt);
      fade(find('.wet'), ramp(spilt, 0.7, 1));
      drooping(find, view);
      find('.puff').forEach((drop, index) => {
        const age = (elapsed - 0.28 - (index % 3) * 0.05) / 0.75;
        if (age <= 0 || age >= 1) drop.style.opacity = '0';
        else drawPuff(drop, 1, 20 + SPLASH[index] * (0.4 + age), 36 - Math.sin(Math.PI * Math.min(1, age * 1.05)) * (10 + index * 5 % 9), 1.7 - age * 0.7);
      });
    },
  },
  iceCube: {
    grip: 13, duration: 2.4, busyFor: 3.6, gravity: 1, squash: 0,
    drawing: `<g class="pool">${oval(20, 40.2, 21, 2.3, 'p c4')}</g><g class="mv"><g class="ft">${feet('p c4')}</g><path class="p body"/><g class="shine">${detail('M9.4 12.4h21.2l-3.4 4.2H12.8z', 'gl', 'opacity=".6"')}${stroke('M9.8 20v8.5', 'white', 1.8, 'opacity=".8"')}</g><g class="wet">${stroke('M13.4 29.6q-1.6 2-2.2 4.4', 'white', 1.6, 'opacity=".8"')}</g><g class="fc">${cheeks(28, 14, [10.6, 29.4])}${asleep(24.2, 29.4, [14.5, 25.5])}</g></g><g class="smoke splash">${puffs(DRIP_X.length)}</g>`,
    show: (find, view) => {
      const { ended, held, elapsed } = view;
      const melted = ended * (1 - 0.35 * held);
      set(find('.body'), 'd', mix(CUBE, CUBE_MELTED, melted));
      set(find('.fc'), 'transform', scaledAbout(20, 26, 1 - 0.14 * melted, 1 - 0.12 * melted, 8 * melted));
      set(find('.ft'), 'transform', `translate(0 ${(-4 * melted).toFixed(2)})`);
      set(find('.pool'), 'transform', scaledAbout(20, 40.2, Math.max(0.01, ramp(ended, 0.15, 1)), Math.max(0.01, ramp(ended, 0.1, 0.6)), 0));
      fade(find('.ft'), 1 - ramp(ended, 0.2, 0.6));
      set(find('.shine'), 'transform', scaledAbout(20, 12, 1 - 0.6 * melted, 1, 14 * melted));
      fade(find('.shine'), 1 - ramp(melted, 0, 0.35));
      fade(find('.wet'), ramp(melted, 0.7, 1));
      find('.puff').forEach((drop, index) => {
        const age = (elapsed - 0.2 - index * 0.38) / 0.6;
        if (age <= 0 || age >= 1) drop.style.opacity = '0';
        else drawPuff(drop, 1, DRIP_X[index], lerp(20 + index * 2.5, 39.5, age * age), 1.2);
      });
    },
  },
  cloud: {
    grip: 16, duration: 2.8, busyFor: 4.2, gravity: 0.3, squash: 0,
    drawing: `<defs>${clipDefinition('hull', CLOUD)}</defs><g class="dry">${oval(20, 42, 11, 1.6, 'shadow')}</g><g class="pool">${oval(20, 40.6, 17, 2, 'p c4')}</g><g class="smoke rain">${puffs(RAIN_X.length)}</g><g class="mv"><g class="puffy">${path(CLOUD)}${clipped('hull', oval(20, 36.5, 19, 5.5, 'f4'))}${cheeks(27.4, 14, [11.2, 28.8])}${asleep(24, 28.8, [15, 25])}</g></g>`,
    show: (find, { ended, held, elapsed, height }) => {
      const size = lerp(1, 0.52 + 0.2 * held, ended);
      set(find('.puffy'), 'transform', scaledAbout(20, 34, size, size, 1.5 * ended));
      set(find('.pool'), 'transform', scaledAbout(20, 40.6, Math.max(0.01, ended), Math.max(0.01, ramp(ended, 0, 0.6)), 0));
      fade(find('.dry'), 1 - ramp(ended, 0, 0.4));
      find('.puff').forEach((drop, index) => {
        const age = (elapsed - 0.15 - index * 0.2) / 0.5;
        if (age <= 0 || age >= 1) drop.style.opacity = '0';
        else drawPuff(drop, 1, 20 + (RAIN_X[index] - 20) * size, lerp(33 + height, 40, age * age), 1.1);
      });
    },
  },
  pebble: {
    grip: 14, duration: 0.8, busyFor: 2.6, gravity: 1, squash: 1.4,
    drawing: `<defs>${clipDefinition('hull', PEBBLE.body)}${clipDefinition('leftHalf', `M-10 4L${CRACK}H-10z`)}${clipDefinition('rightHalf', `M50 4L${CRACK}H50z`)}</defs><g class="mv"><g class="ft">${feet('p c4')}</g>${pebbleHalf('hl', 'leftHalf')}${pebbleHalf('hr', 'rightHalf')}</g><g class="smoke">${puffs(DUST_X.length)}</g>`,
    show: (find, view) => {
      const { ended, held, elapsed, loose } = view;
      const apart = ramp(ended, 0.3, 1) * (1 - 0.7 * held);
      const down = 3.4 * apart;
      set(find('.ft'), 'transform', `translate(0 ${down.toFixed(2)})`);
      drooping(find, view);
      set(find('.hl'), 'transform', `translate(${(-1 * apart).toFixed(2)} ${down.toFixed(2)}) ${turnedAbout(-11 * apart + loose, 13, 38)}`);
      set(find('.hr'), 'transform', `translate(${apart.toFixed(2)} ${down.toFixed(2)}) ${turnedAbout(11 * apart + loose, 27, 38)}`);
      fade(find('.crackline'), ramp(ended, 0, 0.3));
      find('.puff').forEach((dust, index) => {
        const age = (elapsed - 0.4 - (index % 2) * 0.08) / 1.2;
        if (age <= 0 || age >= 1) dust.style.opacity = '0';
        else drawPuff(dust, 0.5 * (1 - age), 20 + DUST_X[index] * (0.8 + age * 0.7), 39.5 - Math.sqrt(age) * (3 + index % 3 * 2), 1 + age * 2.2);
      });
    },
  },
  spark: {
    grip: 15, duration: 1.3, busyFor: 5, gravity: 1, squash: 0,
    drawing: `<g class="dry">${oval(20, 42, 8, 1.6, 'shadow')}</g><g class="mv"><g class="ball">${BOLTS.map((bolt) => `<g class="bolt">${path(bolt)}</g>`).join('')}<circle class="p" cx="20" cy="25.5" r="12.5"/><circle class="f3 core" cx="20" cy="25.5" r="8.5"/>${cheeks(28.4, 14, [11.4, 28.6])}${asleep(25, 29.8, [15, 25])}</g></g><g class="smoke">${puffs(5)}</g>`,
    show: (find, { ended, held, elapsed, height }) => {
      const flicker = ended < 1 ? 0.5 + 0.5 * Math.sin(elapsed * 31) * Math.sin(elapsed * 19) : 1;
      const glow = clamp((1 - ended) * (0.55 + 0.45 * flicker) + 0.25 * held * ended, 0, 1);
      const size = lerp(1, 0.84, ended);
      set(find('.ball'), 'transform', scaledAbout(20, 38, size, size, 3.4 * ended * (1 - held)));
      for (const part of find('.ball')) part.style.setProperty('--n1', `color-mix(in srgb,var(--r1) ${(34 + 66 * glow).toFixed(0)}%,#6f6d74)`);
      fade(find('.core'), 0.55 * glow);
      fade(find('.dry'), 1 - ended);
      find('.bolt').forEach((bolt, index) => {
        const left = 1 - ramp(ended, 0.1 + index * 0.2, 0.5 + index * 0.2);
        bolt.setAttribute('transform', scaledAbout(20, 25.5, Math.max(0.01, 0.4 + 0.6 * left), Math.max(0.01, 0.4 + 0.6 * left), 0));
        bolt.style.opacity = String(left * (0.4 + 0.6 * flicker));
      });
      find('.puff').forEach((smoke, index) => {
        const age = (elapsed - 1 - index * 0.55) / 1.7;
        if (age <= 0 || age >= 1) smoke.style.opacity = '0';
        else drawPuff(smoke, 0.42 * Math.sin(Math.PI * Math.sqrt(age)), 20 + Math.sin(age * 5 + index) * 3 * age, 19 + height - age * 20, 1.2 + age * 2.6);
      });
    },
  },
} satisfies Record<NewElemental, Ending>;
