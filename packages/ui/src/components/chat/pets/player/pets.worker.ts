import { afterDelay } from '@/lib/timing/afterDelay';
import { createPainter, type Painter } from '../model/painter';
import { orderKey, sheetOf, stillFrameOf, type ClipOrder, type ClipReply, type ClipRequest } from './clipProtocol';
import { createDrawQueue, type FrameToDraw } from './drawQueue';
import { readSheet, saveSheet } from './savedSheets';

type Job = { order: ClipOrder; sheet: OffscreenCanvas | null; isAhead: boolean };

const queue = createDrawQueue();
const jobs = new Map<number, Job>();
const canvas = new OffscreenCanvas(1, 1);
let painter: Painter | null = null;
let isDrawing = false;

const post = (reply: ClipReply, transfer: Transferable[] = []) => self.postMessage(reply, { transfer });
const fail = (id: number, { message }: Error) => {
  queue.drop(id);
  jobs.delete(id);
  post({ type: 'failed', id, message });
};

const startPainter = (): Painter => {
  try {
    return createPainter(canvas);
  } catch (error) {
    post({ type: 'cannotDraw' });
    throw error;
  }
};

const drawFrame = async ({ id, index, isLast }: FrameToDraw, job: Job): Promise<void> => {
  const { order } = job;
  const { width } = order;
  const { columns, rows } = sheetOf(order);
  painter ??= startPainter();
  if (order.look) painter.paint(order.look, order.clip, order.still ? stillFrameOf(order.clip) : index, width);
  else painter.paintLaptop(order.clip, index, width);
  const { height } = canvas;
  job.sheet ??= new OffscreenCanvas(width * columns, height * rows);
  const ink = job.sheet.getContext('2d');
  if (!ink) throw new Error('No 2D canvas to collect the frames on');
  ink.drawImage(canvas, (index % columns) * width, Math.floor(index / columns) * height);
  if (index === 0) {
    const picture = await createImageBitmap(canvas);
    post({ type: 'first', id, picture }, [picture]);
  }
  if (!isLast) return;
  const packed = await job.sheet.convertToBlob({ type: 'image/webp', quality: 0.9 });
  const saving = saveSheet(orderKey(job.order), packed);
  const isSaved = job.isAhead && await saving;
  jobs.delete(id);
  if (isSaved && job.isAhead) {
    post({ type: 'saved', id });
    return;
  }
  const sheet = job.sheet.transferToImageBitmap();
  post({ type: 'sheet', id, sheet }, [sheet]);
};

const letMessagesIn = (): Promise<void> => new Promise((resolve) => { afterDelay(0, resolve); });

const drawAll = async (): Promise<void> => {
  if (isDrawing) return;
  isDrawing = true;
  for (let frame = queue.next(); frame; frame = queue.next()) {
    const job = jobs.get(frame.id);
    if (job) await drawFrame(frame, job).catch((error: Error) => fail(frame.id, error));
    await letMessagesIn();
  }
  isDrawing = false;
};

const start = async (id: number, order: ClipOrder, isAhead: boolean): Promise<void> => {
  const job: Job = { order, sheet: null, isAhead };
  jobs.set(id, job);
  const saved = await readSheet(orderKey(order));
  if (!jobs.has(id)) return;
  if (saved && job.isAhead) {
    jobs.delete(id);
    post({ type: 'saved', id });
    return;
  }
  if (saved) {
    const sheet = await createImageBitmap(saved).catch(() => null);
    if (sheet) {
      jobs.delete(id);
      post({ type: 'sheet', id, sheet }, [sheet]);
      return;
    }
  }
  queue.add(id, sheetOf(order).frames, job.isAhead);
  await drawAll();
};

self.addEventListener('message', ({ data }: MessageEvent<ClipRequest>) => {
  if (data.type === 'draw') {
    void start(data.id, data.order, data.isAhead).catch((error: Error) => fail(data.id, error));
    return;
  }
  if (data.type === 'hurry') {
    const job = jobs.get(data.id);
    if (job) job.isAhead = false;
    queue.hurry(data.id);
    return;
  }
  queue.drop(data.id);
  jobs.delete(data.id);
});
