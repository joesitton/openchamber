import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { bridgeRowToCard, cardHoldsPointer, isOnWayToCard } from './rowCardBridge';

const row = { left: 10, right: 266, top: 100, bottom: 149 };
const lastOnRow = { x: 200, y: 148 };

for (const [side, card, flip] of [
  ['after', { left: 264, right: 584, top: 52, bottom: 196 }, (x: number) => x],
  ['before', { left: -308, right: 12, top: 52, bottom: 196 }, (x: number) => 276 - x],
] as const) {
  describe(`a card ${side} its row`, () => {
    const onWay = (x: number, y: number) => isOnWayToCard({ x: flip(x), y }, { ...lastOnRow, x: flip(lastOnRow.x) }, row, card);

    test('holds a pointer heading for either end of the card', () => {
      expect(onWay(232, 168)).toBe(true);
      expect(onWay(250, 90)).toBe(true);
    });

    test('holds a slow pointer whose first whole-pixel step off the row is straight up or down', () => {
      expect(onWay(200, 150)).toBe(true);
    });

    test('lets go of a pointer moving straight up or down, away, or past the card\'s end', () => {
      expect(onWay(200, 160)).toBe(false);
      expect(onWay(170, 160)).toBe(false);
      expect(onWay(210, 190)).toBe(false);
      expect(onWay(400, 230)).toBe(false);
    });
  });
}

test('a pointer that left the card is only held level with the row', () => {
  const card = { left: 274, right: 584, top: 52, bottom: 196 };
  expect(isOnWayToCard({ x: 270, y: 120 }, null, row, card)).toBe(true);
  expect(isOnWayToCard({ x: 270, y: 180 }, null, row, card)).toBe(false);
});

test('an open card closes on the first move off its path, and holds nothing once removed', async () => {
  const win = new Window({ url: 'http://localhost/' });
  const names = ['document', 'MouseEvent', 'Node'] as const;
  const previous = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  for (const name of names) Object.defineProperty(globalThis, name, { value: win[name], configurable: true, writable: true });
  try {
    const element = (box: typeof row) => {
      const node = document.createElement('div');
      node.getBoundingClientRect = () => ({ ...box, x: box.left, y: box.top, width: box.right - box.left, height: box.bottom - box.top, toJSON: () => ({}) });
      return node;
    };
    let closed = 0;
    const card = element({ left: 264, right: 584, top: 52, bottom: 196 });
    const at = (x: number, y: number) => new MouseEvent('mousemove', { clientX: x, clientY: y });
    const open = () => bridgeRowToCard({ row: element(row), openedBy: at(200, 148), getCard: () => card, close: () => { closed += 1; } });

    const removeFirst = open();
    document.documentElement.dispatchEvent(new MouseEvent('mouseleave'));
    expect(closed).toBe(1);
    document.dispatchEvent(new MouseEvent('pointerdown'));
    expect(closed).toBe(2);
    removeFirst();
    closed = 0;

    const remove = open();
    for (const [x, y] of [[232, 168], [300, 180]] as const) document.dispatchEvent(at(x, y));
    expect(closed).toBe(0);
    expect(cardHoldsPointer(at(300, 180))).toBe(true);
    // Back out of the card below the row: the way in no longer counts.
    document.dispatchEvent(at(232, 168));
    expect(closed).toBe(1);

    remove();
    document.dispatchEvent(at(900, 900));
    expect(closed).toBe(1);
    expect(cardHoldsPointer(at(300, 180))).toBe(false);
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
    await win.happyDOM.close();
  }
});
