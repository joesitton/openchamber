import { expect, test } from 'bun:test';
import { PET_KINDS } from '../petState';
import { drawFront } from './frontPose';
import { frontRig, HAND_HALF, thumbAt } from './rig';
import { drawWork } from './workPose';

const WORK = ['read', 'find', 'edit', 'term'] as const;
const kindsWith = (arms: string) => PET_KINDS.filter((kind) => frontRig(kind).arms === arms);

test('sea animals have fins and the cloud has loose balls for hands', () => {
  expect(kindsWith('fins').sort()).toEqual(['hammerhead', 'penguin']);
  expect(kindsWith('balls')).toEqual(['cloud']);
});

for (const kind of [...kindsWith('fins'), ...kindsWith('balls')]) {
  test(`${kind} never shows a hand with fingers`, () => {
    for (const drawing of [drawFront(kind, false), ...WORK.map((activity) => drawWork(kind, activity, false))]) {
      expect(drawing).not.toContain('class="hand"');
    }
  });
}

for (const kind of kindsWith('balls')) {
  test(`${kind} has balls and no arms, at work too`, () => {
    for (const drawing of [drawFront(kind, false), ...WORK.map((activity) => drawWork(kind, activity, false))]) {
      expect(drawing).toContain('class="ball"');
      expect(/class="limb[^"]*" d="M/.test(drawing)).toBe(false);
    }
  });
}

for (const kind of PET_KINDS) {
  test(`${kind} keeps its tail behind its arms`, () => {
    const drawing = drawFront(kind, false);
    const tail = drawing.indexOf('<path class="tl" d="M14 31.5');
    if (kind === 'cat') expect(tail).toBeGreaterThan(-1);
    if (tail > -1) expect(tail).toBeLessThan(drawing.indexOf('class="limb"'));
  });
}

for (const kind of PET_KINDS) {
  test(`${kind} keeps both arms behind its body at work`, () => {
    for (const activity of WORK) {
      const drawing = drawWork(kind, activity, false);
      const arms = [...drawing.matchAll(/class="arm /g)].map((match) => match.index);
      expect(arms.length).toBeGreaterThan(0);
      for (const arm of arms) expect(arm).toBeLessThan(drawing.indexOf('class="lean"'));
    }
  });
}

for (const kind of kindsWith('hands')) {
  test(`${kind} keeps every arm behind its body, so only a hand can rest on its face`, () => {
    const drawing = drawFront(kind, false);
    const body = drawing.lastIndexOf('<g class="body">', drawing.indexOf('class="face"'));
    const arms = [...drawing.matchAll(/class="limb"/g)].map((match) => match.index);
    expect(arms.length).toBeGreaterThan(0);
    for (const arm of arms) expect(arm).toBeLessThan(body);
  });

  test(`${kind} rests its thinking hand clear of both eyes`, () => {
    const { eyes, temple } = frontRig(kind);
    const [x, y] = temple.hand;
    for (const eye of eyes) {
      const apart = x - HAND_HALF >= eye.right || x + HAND_HALF <= eye.left || y - HAND_HALF >= eye.bottom || y + HAND_HALF <= eye.top;
      expect(apart).toBe(true);
    }
  });

  test(`${kind} keeps its thinking hand on its body, not out in the air`, () => {
    const { temple, reach } = frontRig(kind);
    expect(temple.hand[0]).toBeLessThanOrEqual(reach);
  });

  test(`${kind} grows every arm from its one shoulder`, () => {
    const { shoulder, raised, hanging, temple } = frontRig(kind);
    for (const arm of [raised, hanging, temple]) expect(arm.d.startsWith(`M${shoulder[0]} ${shoulder[1]}Q`)).toBe(true);
  });

  test(`${kind} keeps its thumb on the body side, and on top when the hand rests on its face`, () => {
    const { raised, hanging, temple } = frontRig(kind);
    expect(thumbAt(raised)[0]).toBeLessThan(0);
    expect(thumbAt(hanging)[0]).toBeLessThan(0);
    expect(thumbAt(temple)[1]).toBeLessThan(0);
  });

  test(`${kind} holds the stop sign where its raised hand is`, () => {
    const { raised, sign } = frontRig(kind);
    expect(sign.grip).toEqual(raised.hand);
  });
}
