import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test';
import type { ClipOrder, ClipReply, ClipRequest } from './clipProtocol';
import { usePetDrawability } from './drawability';

const worker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
let library: typeof import('./clipLibrary');
const drawer = new EventTarget();
let requests: ClipRequest[] = [];

class FakeWorker {
  addEventListener = drawer.addEventListener.bind(drawer);
  postMessage(request: ClipRequest) { requests.push(request); }
  terminate() { requests = []; }
}

const orderOf = (coat: number): ClipOrder => ({ look: { kind: 'cat', coat, hasHat: false }, clip: 'done', width: 100, still: false });
const picture = () => {
  const closed = { count: 0 };
  // SAFETY: the library only stores and closes a bitmap.
  return { closed, bitmap: { close: () => { closed.count += 1; } } as ImageBitmap };
};
const reply = (data: ClipReply) => drawer.dispatchEvent(new MessageEvent('message', { data }));
const asked = () => requests.map((request) => (request.type === 'draw' ? `draw${request.isAhead ? ' ahead' : ''} ${request.id}` : `${request.type} ${request.id}`));

beforeAll(async () => {
  Object.defineProperty(globalThis, 'Worker', { value: FakeWorker, configurable: true, writable: true });
  library = await import('./clipLibrary');
});
afterEach(() => { requests = []; });
afterAll(() => {
  if (worker) Object.defineProperty(globalThis, 'Worker', worker);
  else Reflect.deleteProperty(globalThis, 'Worker');
});

test('a clip is drawn ahead once, and its pictures are not kept in memory', () => {
  library.prepareClip(orderOf(0));
  library.prepareClip(orderOf(0));
  expect(asked()).toEqual(['draw ahead 1']);
  const first = picture();
  reply({ type: 'first', id: 1, picture: first.bitmap });
  reply({ type: 'saved', id: 1 });
  expect(first.closed.count).toBe(1);
  library.prepareClip(orderOf(0));
  expect(asked()).toEqual(['draw ahead 1']);
});

test('a clip that is needed while it is drawn ahead goes to the front instead of being drawn twice', () => {
  library.prepareClip(orderOf(1));
  const id = requests[0].id;
  let changes = 0;
  const { pictures } = library.borrowClip(orderOf(1), () => { changes += 1; });
  expect(asked()).toEqual([`draw ahead ${id}`, `hurry ${id}`]);
  const sheet = picture();
  reply({ type: 'sheet', id, sheet: sheet.bitmap });
  expect(pictures.sheet).toBe(sheet.bitmap);
  expect(changes).toBe(1);
});

test('a clip that was saved just before it was needed is read back', () => {
  library.prepareClip(orderOf(2));
  const id = requests[0].id;
  const { pictures } = library.borrowClip(orderOf(2), () => undefined);
  reply({ type: 'saved', id });
  expect(asked().at(-1)).toBe(`draw ${id}`);
  const sheet = picture();
  reply({ type: 'sheet', id, sheet: sheet.bitmap });
  expect(pictures.sheet).toBe(sheet.bitmap);
});

test('a clip drawn ahead that could not be saved is kept and used without another request', () => {
  library.prepareClip(orderOf(3));
  const id = requests[0].id;
  const sheet = picture();
  reply({ type: 'sheet', id, sheet: sheet.bitmap });
  const { pictures } = library.borrowClip(orderOf(3), () => undefined);
  expect(pictures.sheet).toBe(sheet.bitmap);
  expect(asked()).toEqual([`draw ahead ${id}`]);
});

test('unsaved clips drawn ahead do not pile up in memory', () => {
  const sheets = Array.from({ length: 30 }, (_, index) => {
    library.prepareClip(orderOf(100 + index));
    const sheet = picture();
    reply({ type: 'sheet', id: requests[index].id, sheet: sheet.bitmap });
    return sheet;
  });
  expect(sheets.filter(({ closed }) => closed.count === 0)).toHaveLength(24);
  expect(sheets[29].closed.count).toBe(0);
});

test('one clip that fails does not mean this browser cannot draw', () => {
  library.borrowClip(orderOf(4), () => undefined);
  reply({ type: 'failed', id: requests[0].id, message: 'lost' });
  expect(usePetDrawability.getState().canDraw).toBe(true);
});

test('a worker without WebGL, or one that does not start, says that pets cannot be drawn', () => {
  reply({ type: 'cannotDraw' });
  expect(usePetDrawability.getState().canDraw).toBe(false);

  usePetDrawability.setState({ canDraw: true });
  drawer.dispatchEvent(new Event('error'));
  expect(usePetDrawability.getState().canDraw).toBe(false);
});
