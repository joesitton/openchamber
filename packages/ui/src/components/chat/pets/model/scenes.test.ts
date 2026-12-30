import { expect, test } from 'bun:test';
import { canKick, CLIPS, LAPTOP_FRAME, MODEL_KINDS, type ClipName, type Frame } from './clips';
import { laptopScene, sceneAt } from './scenes';
import { drawnParts, reachOf } from './sceneReach.test-support';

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
    const last = CLIPS.failed.frames - 1;
    const [bare, hatted] = [false, true].map((hasHat) => drawnParts(sceneAt({ kind, coat: 0, hasHat }, 'failed', last)).length);
    expect(hatted).toBeGreaterThan(bare);
  });
});

for (const face of ['code', 'terminal', 'shut'] as const) {
  test(`the ${face} laptop stays inside its picture`, () => {
    expect(framesOutside(reachOf(laptopScene(face)), LAPTOP_FRAME)).toBe(false);
  });
}

test('a pet without feet refuses to kick', () => {
  expect(() => sceneAt({ kind: 'ghost', coat: 0, hasHat: false }, 'kickRead', 0)).toThrow('no feet');
});
