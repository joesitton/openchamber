import { orderKey, type ClipOrder, type ClipReply, type ClipRequest } from './clipProtocol';
import { usePetDrawability } from './drawability';

export type ClipPictures = { first: ImageBitmap | null; sheet: ImageBitmap | null; hasFailed: boolean };
type Entry = ClipPictures & { id: number; key: string; order: ClipOrder; isAhead: boolean; users: Set<() => void> };

const MAX_UNUSED_SHEETS = 24;

const entries = new Map<string, Entry>();
const drawnAhead = new Set<string>();
let nextId = 1;
let worker: Worker | null = null;

const entryOf = (id: number): Entry | undefined => [...entries.values()].find((entry) => entry.id === id);
const tell = (entry: Entry): void => { for (const onChange of entry.users) onChange(); };
const forget = (entry: Entry): void => {
  entries.delete(entry.key);
  entry.first?.close();
  entry.sheet?.close();
};
const giveUp = (entry: Entry): void => {
  entry.hasFailed = true;
  tell(entry);
  if (entry.users.size === 0) forget(entry);
};

const forgetOldest = (): void => {
  const unused = [...entries.values()].filter(({ users, sheet }) => sheet && users.size === 0);
  for (const entry of unused.slice(0, Math.max(0, unused.length - MAX_UNUSED_SHEETS))) forget(entry);
};

const receive = (reply: ClipReply): void => {
  if (reply.type === 'cannotDraw') {
    usePetDrawability.setState({ canDraw: false });
    return;
  }
  const entry = entryOf(reply.id);
  if (!entry) {
    if (reply.type === 'first') reply.picture.close();
    if (reply.type === 'sheet') reply.sheet.close();
    return;
  }
  if (reply.type === 'failed') {
    console.warn(`[pets] could not draw ${entry.key}: ${reply.message}`);
    giveUp(entry);
    return;
  }
  if (reply.type === 'saved') {
    if (entry.users.size === 0) forget(entry);
    else send({ type: 'draw', id: entry.id, order: entry.order, isAhead: false });
    return;
  }
  if (reply.type === 'first') {
    entry.first?.close();
    entry.first = reply.picture;
  } else {
    entry.sheet = reply.sheet;
    entry.isAhead = false;
    entry.first?.close();
    entry.first = null;
    forgetOldest();
  }
  tell(entry);
};

const startWorker = (): Worker => {
  const started = new Worker(new URL('./pets.worker.ts', import.meta.url), { type: 'module', name: 'pets' });
  started.addEventListener('message', (event: MessageEvent<ClipReply>) => receive(event.data));
  started.addEventListener('error', () => {
    started.terminate();
    worker = null;
    usePetDrawability.setState({ canDraw: false });
    for (const entry of entries.values()) if (!entry.sheet) giveUp(entry);
  });
  return started;
};

const send = (request: ClipRequest): void => {
  worker ??= startWorker();
  worker.postMessage(request);
};

export type BorrowedClip = { pictures: ClipPictures; giveBack: () => void };

const requestClip = (key: string, order: ClipOrder, isAhead: boolean): Entry => {
  const entry: Entry = { id: nextId, key, order, isAhead, first: null, sheet: null, hasFailed: false, users: new Set() };
  nextId += 1;
  entries.set(key, entry);
  send({ type: 'draw', id: entry.id, order, isAhead });
  return entry;
};

export const prepareClip = (order: ClipOrder): void => {
  const key = orderKey(order);
  if (drawnAhead.has(key)) return;
  drawnAhead.add(key);
  if (!entries.has(key)) requestClip(key, order, true);
};

export const borrowClip = (order: ClipOrder, onChange: () => void): BorrowedClip => {
  const key = orderKey(order);
  const known = entries.get(key);
  const entry = known ?? requestClip(key, order, false);
  if (known) {
    entries.delete(key);
    entries.set(key, known);
  }
  if (entry.isAhead) {
    entry.isAhead = false;
    send({ type: 'hurry', id: entry.id });
  }
  entry.users.add(onChange);
  return {
    pictures: entry,
    giveBack: () => {
      entry.users.delete(onChange);
      if (entry.users.size > 0) return;
      if (!entry.sheet) {
        drawnAhead.delete(key);
        if (!entry.hasFailed) send({ type: 'drop', id: entry.id });
        forget(entry);
        return;
      }
      forgetOldest();
    },
  };
};
