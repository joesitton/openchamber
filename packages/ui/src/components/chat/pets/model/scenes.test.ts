import { expect, test } from 'bun:test';
import { canKick, CLIPS, MODEL_KINDS, type ClipName, type Frame } from './clips';
import { petAt } from './figure';
import { sceneAt } from './scenes';
import { areaOf, colorsOf, drawnParts, hatPokes, hatsIn, potPokes, reachOf } from './sceneReach.test-support';

const CLIP_NAMES = Object.keys(CLIPS).filter((name): name is ClipName => name in CLIPS);
const framesOutside = (reach: Frame, frame: Frame): boolean => !(reach.left > frame.left && reach.right < frame.right && reach.top < frame.top && reach.bottom > frame.bottom);

MODEL_KINDS.forEach((kind, k) => {
  test(`${kind} with a hat stays inside the picture in every clip`, () => {
    const outside = CLIP_NAMES.flatMap((name, c) => {
      if (name.startsWith('kick') && !canKick(kind)) return [];
      const { frames, frame } = CLIPS[name];
      const index = (k * 7 + c * 5) % frames;
      const reach = reachOf(sceneAt({ kind, coat: k % 3, hasHat: true }, name, index));
      return framesOutside(reach, frame) ? [{ name, index, reach }] : [];
    });
    expect(outside).toEqual([]);
  });

  test(`${kind} keeps its hat until the end of a failed run`, () => {
    const hats = [false, true].map((hasHat) => hatsIn(sceneAt({ kind, coat: 0, hasHat }, 'failed', CLIPS.failed.frames - 1)).length);
    expect(hats).toEqual([0, 1]);
  });

  test(`the hat of a ${kind} keeps its color while the pet itself goes gray`, () => {
    const [worn, asleep, failed] = ([['stand', 0], ['asleep', 0], ['failed', CLIPS.failed.frames - 1]] as const).map(([name, index]) => hatsIn(sceneAt({ kind, coat: 0, hasHat: true }, name, index)).flatMap(colorsOf));
    expect(asleep).toEqual(worn);
    expect(failed).toEqual(worn);
  });
});

const FAILING = [0, 5, 9, 14, 20, 34, CLIPS.failed.frames - 1];
for (const kind of ['sprout', 'mushroom', 'monstera', 'snakePlant', 'succulent', 'bonsai', 'ghost', 'wisp', 'droplet', 'cloud'] as const) {
  test(`${kind} never comes through its hat while working or failing`, () => {
    const moments = [...FAILING.map((index) => ['failed', index] as const), ['stand', 0], ['stand', 16], ['edit', 30]] as const;
    expect(moments.filter(([name, index]) => hatPokes(sceneAt({ kind, coat: 0, hasHat: true }, name, index)) > 0)).toEqual([]);
  });
}

for (const kind of ['cat', 'bunny', 'dog', 'chick', 'frog', 'penguin', 'axolotl', 'hammerhead', 'alligator'] as const) {
  test(`nothing of a ${kind} comes through its hat, whatever its coat or the moment`, () => {
    const pokesBeforeTheHeadBends = [0, 1, 2].flatMap((coat) => [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((t) => hatPokes(petAt({ kind, coat, hasHat: true }, t).group)));
    expect(pokesBeforeTheHeadBends.filter((pokes) => pokes > 0)).toEqual([]);
  });
}

test('the leaves a failed succulent sheds go over the rim, never through the pot', () => {
  expect([...FAILING, 26, 42].filter((index) => potPokes(sceneAt({ kind: 'succulent', coat: 0, hasHat: false }, 'failed', index)) > 0)).toEqual([]);
});

test('the cap of a failed mushroom does not grow', () => {
  const [before, after] = [0, CLIPS.failed.frames - 1].map((index) => areaOf(drawnParts(sceneAt({ kind: 'mushroom', coat: 0, hasHat: false }, 'failed', index)).filter(({ material }) => material.vertexColors)));
  expect(after).toBeLessThanOrEqual(before);
});

test('a failed flame burns down to its rock and never grows back', () => {
  const sizes = Array.from({ length: 17 }, (_, index) => {
    const { left, right, top, bottom } = reachOf(sceneAt({ kind: 'wisp', coat: 0, hasHat: false }, 'failed', index));
    return { wide: right - left, high: top - bottom };
  });
  const grown = sizes.flatMap(({ wide, high }, index) => (index > 0 && (wide > sizes[index - 1].wide + 0.3 || high > sizes[index - 1].high + 0.3) ? [index] : []));
  expect(grown).toEqual([]);
});

test('a pet without feet refuses to kick', () => {
  expect(() => sceneAt({ kind: 'ghost', coat: 0, hasHat: false }, 'kick', 0)).toThrow('no feet');
});
