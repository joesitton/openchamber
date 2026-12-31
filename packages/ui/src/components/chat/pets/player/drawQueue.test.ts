import { expect, test } from 'bun:test';
import { createDrawQueue } from './drawQueue';

const drain = (queue: ReturnType<typeof createDrawQueue>): string[] => {
  const drawn: string[] = [];
  for (let next = queue.next(); next; next = queue.next()) drawn.push(`${next.id}:${next.index}`);
  return drawn;
};

test('every clip gets its first frame before any clip is finished', () => {
  const queue = createDrawQueue();
  queue.add(1, 3);
  queue.add(2, 2);
  expect(drain(queue)).toEqual(['1:0', '2:0', '1:1', '1:2', '2:1']);
});

test('a clip asked for while another is being drawn shows its first frame next', () => {
  const queue = createDrawQueue();
  queue.add(1, 4);
  queue.next();
  queue.next();
  queue.add(2, 2);
  expect(drain(queue)).toEqual(['2:0', '1:2', '1:3', '2:1']);
});

test('a clip nobody wants any more is not drawn further', () => {
  const queue = createDrawQueue();
  queue.add(1, 4);
  queue.add(2, 1);
  queue.next();
  queue.drop(1);
  expect(drain(queue)).toEqual(['2:0']);
});

test('a clip drawn ahead waits for every clip that is shown now, until it is needed itself', () => {
  const queue = createDrawQueue();
  queue.add(1, 3, true);
  expect(queue.next()?.id).toBe(1);
  queue.add(2, 2);
  queue.add(3, 1, true);
  expect(queue.next()?.id).toBe(2);
  queue.hurry(3);
  expect(drain(queue)).toEqual(['3:0', '2:1', '1:1', '1:2']);
});

test('the last frame of a clip is marked, so it can be packed and saved', () => {
  const queue = createDrawQueue();
  queue.add(1, 2);
  expect(queue.next()).toEqual({ id: 1, index: 0, isLast: false });
  expect(queue.next()).toEqual({ id: 1, index: 1, isLast: true });
  expect(queue.next()).toBeNull();
});
