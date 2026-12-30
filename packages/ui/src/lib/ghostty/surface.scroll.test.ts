import { afterEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';

import { GhosttyTerminalSurface } from './surface';

const CELL_HEIGHT = 18;
const ROWS = 10;
const PADDING = 4;
const HEIGHT = ROWS * CELL_HEIGHT + PADDING * 2;

let dom: Window | null = null;
let surface: GhosttyTerminalSurface | null = null;

afterEach(() => {
  surface?.dispose();
  surface = null;
  dom?.happyDOM.abort();
  dom = null;
});

/** A real surface over the real WebAssembly; the canvas records where each row's text lands. */
async function createSurface({ reducedMotion = false } = {}) {
  const happyWindow = new Window({ url: 'http://localhost/' });
  dom = happyWindow;
  let translateY = 0;
  const box = { height: HEIGHT };
  const rects: number[][] = [];
  const saved: number[] = [];
  let drawn = new Map<string, number>();
  const context = {
    canvas: { width: 800, height: HEIGHT * 2 },
    save: () => saved.push(translateY),
    restore: () => { translateY = saved.pop() ?? 0; },
    translate: (_x: number, y: number) => { translateY += y; },
    setTransform() {}, resetTransform() {}, beginPath() {}, clip() {},
    rect: (...args: number[]) => rects.push(args),
    fillRect() {}, strokeRect() {},
    fillText: (text: string, _x: number, y: number) => drawn.set(text.trim(), y + translateY),
    measureText: () => ({ width: 8, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 }),
  };
  Object.defineProperty(happyWindow.HTMLCanvasElement.prototype, 'getContext', { value: () => context });
  Object.defineProperty(happyWindow.document, 'fonts', {
    value: { load: async () => [], add() {}, addEventListener() {}, removeEventListener() {} },
  });
  Object.defineProperty(happyWindow.HTMLElement.prototype, 'clientWidth', { value: 400 });
  Object.defineProperty(happyWindow.HTMLElement.prototype, 'clientHeight', { get: () => box.height });
  const timers: Array<() => void> = [];
  Object.defineProperty(happyWindow, 'setInterval', { value: (run: () => void) => timers.push(run) });
  Object.defineProperty(happyWindow, 'devicePixelRatio', { value: 2 });
  Object.defineProperty(happyWindow, 'matchMedia', {
    value: (query: string) => ({
      matches: query.includes('reduced-motion') && reducedMotion, addEventListener() {}, removeEventListener() {},
    }),
  });
  const frames: FrameRequestCallback[] = [];
  Object.defineProperty(happyWindow, 'requestAnimationFrame', { value: (run: FrameRequestCallback) => frames.push(run) });
  Object.defineProperty(happyWindow, 'cancelAnimationFrame', { value: () => {} });
  Object.assign(globalThis, {
    window: happyWindow, document: happyWindow.document, navigator: happyWindow.navigator,
    Event: happyWindow.Event, CustomEvent: happyWindow.CustomEvent, ResizeObserver: happyWindow.ResizeObserver,
  });
  const sent: string[] = [];
  const terminal = await GhosttyTerminalSurface.create(document.createElement('div'), {
    labels: { input: 'Terminal input', scrollbar: 'Terminal scrollback' },
    theme: { foreground: { r: 255, g: 255, b: 255 }, background: { r: 0, g: 0, b: 0 }, cursor: { r: 255, g: 255, b: 255 } },
    onData: (data) => sent.push(data),
    onResize() {},
  });
  surface = terminal;
  Object.assign(terminal.canvas, {
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 400, bottom: box.height, width: 400, height: box.height }),
    setPointerCapture() {},
    hasPointerCapture: () => true,
  });
  /** Runs the pending frame and returns where each line was drawn. */
  const frame = () => {
    drawn = new Map();
    for (const run of frames.splice(0)) run(performance.now());
    return drawn;
  };
  const dispatch = (target: HTMLElement, type: string, init: object) => {
    target.dispatchEvent(Object.assign(new happyWindow.Event(type, { cancelable: true }) as unknown as Event, init));
  };
  const wheel = (init: { deltaY: number; deltaMode?: number; wheelDeltaY?: number; clientX?: number; clientY?: number }) => {
    dispatch(terminal.canvas, 'wheel', { deltaMode: 0, buttons: 0, ...init });
  };
  terminal.write(Array.from({ length: 100 }, (_, index) => `line-${index}\r\n`).join(''));
  return { terminal, frame, wheel, dispatch, sent, box, rects, timers, pending: () => frames.length };
}

test('the canvas box has the exact size of its bitmap, whatever fraction the panel ends on', async () => {
  const { terminal, box } = await createSurface();
  expect([terminal.canvas.width, terminal.canvas.style.width]).toEqual([800, '400px']);
  expect([terminal.canvas.height, terminal.canvas.style.height]).toEqual([HEIGHT * 2, `${HEIGHT}px`]);
  box.height = HEIGHT + 31;
  terminal.fit();
  expect([terminal.canvas.height, terminal.canvas.style.height]).toEqual([(HEIGHT + 31) * 2, `${HEIGHT + 31}px`]);
});

const BASELINE = 13;
/** One pixel into the row whose text sits on this baseline. */
const topOf = (baseline: number) => baseline - BASELINE + 1;
/** One and a half rows up: the row entering below is the last line of text. */
const PARKED = { deltaY: -27, wheelDeltaY: 81 };

describe('scrolling the scrollback', () => {
  test('a trackpad moves the text by pixels and shows the line entering at the bottom', async () => {
    const { frame, wheel, rects } = await createSurface();
    const start = frame().get('line-95')!;
    expect(start).toBeGreaterThan(0);
    rects.length = 0;
    wheel({ deltaY: -5, wheelDeltaY: 15 });
    expect(frame().get('line-95')).toBe(start + 5);
    // Partial rows are cut at the grid's own edges, not drawn into the padding.
    expect(rects[0]).toEqual([0, PADDING, 800, ROWS * CELL_HEIGHT]);
    wheel({ deltaY: -2.5, wheelDeltaY: 7 });
    expect(frame().get('line-95')).toBe(start + 7.5);
    // Several rows later the text has moved by exactly that distance, wherever the row boundary fell.
    wheel({ deltaY: -60, wheelDeltaY: 181 });
    const lines = frame();
    expect(lines.get('line-91')).toBe(start + 67.5 - 4 * CELL_HEIGHT);
    expect(lines.size).toBe(ROWS + 1);
  });

  test('a wheel notch glides, and reduced motion applies it at once', async () => {
    const gliding = await createSurface();
    const start = gliding.frame().get('line-91')!;
    gliding.wheel({ deltaY: -54, wheelDeltaY: 120 });
    const first = gliding.frame().get('line-91')!;
    expect(first).toBeGreaterThan(start);
    expect(first).toBeLessThan(start + 54);
    expect(gliding.pending()).toBe(1);
    gliding.terminal.dispose();

    const still = await createSurface({ reducedMotion: true });
    const before = still.frame().get('line-91')!;
    still.wheel({ deltaY: -54, wheelDeltaY: 120 });
    expect(still.frame().get('line-91')).toBe(before + 54);
  });

  test('text selected between two rows is the text under the pointer', async () => {
    const { terminal, frame, wheel } = await createSurface();
    frame();
    wheel(PARKED);
    const lines = frame();
    for (const line of ['line-90', 'line-95', 'line-99']) {
      expect(terminal.selectWordAt(PADDING + 4, topOf(lines.get(line)!))).toBe(true);
      expect(terminal.getSelection()).toBe(line);
    }
  });

  test('a link on the row entering below opens', async () => {
    const { terminal, frame, wheel } = await createSurface();
    terminal.write('https://openchamber.dev\r\n');
    frame();
    wheel(PARKED);
    const y = topOf(frame().get('https://openchamber.dev')!);
    expect(terminal.linkAt(PADDING + 4, y)?.text).toBe('https://openchamber.dev');
  });

  test('a program that claims the mouse hears the row under the pointer, down to the bottom edge', async () => {
    const { terminal, frame, wheel, sent } = await createSurface();
    frame();
    wheel(PARKED);
    const lines = frame();
    terminal.write('\x1b[?1000h\x1b[?1006h');
    // The viewport starts at line-89, so line-92 is its fourth row.
    wheel({ deltaY: 1, deltaMode: 1, clientX: PADDING + 4, clientY: topOf(lines.get('line-92')!) });
    wheel({ deltaY: 1, deltaMode: 1, clientX: PADDING + 4, clientY: HEIGHT - 1 });
    expect(sent).toEqual(['\x1b[<65;1;4M', '\x1b[<65;1;10M']);
  });

  test('the input field and composed text follow the cursor between two rows', async () => {
    const { terminal, frame, wheel, dispatch } = await createSurface();
    frame();
    wheel({ deltaY: -9, wheelDeltaY: 27 });
    frame();
    dispatch(terminal.input, 'compositionupdate', { data: 'é' });
    // The cursor is on the row entering below: the text shows there, the field stays inside the terminal.
    expect(terminal.preedit.style.top).toBe('175px');
    expect(terminal.input.style.top).toBe('166px');
    terminal.write('\x1b[5A');
    frame();
    expect(terminal.preedit.style.top).toBe('85px');
    expect(terminal.input.style.top).toBe('85px');
  });

  test('the scrollbar thumb includes the part of a row', async () => {
    const { terminal, frame, wheel } = await createSurface();
    frame();
    wheel(PARKED);
    frame();
    const thumb = terminal.scrollbar.firstElementChild as HTMLElement;
    // 89.5 of 91 rows down a track with 162 px of travel.
    expect(Number.parseFloat(thumb.style.transform.replace('translateY(', ''))).toBeCloseTo(159.33, 1);
  });

  test('a jump by whole rows puts the text back on a row', async () => {
    const { terminal, frame, wheel, dispatch } = await createSurface();
    const start = frame().get('line-91')!;
    wheel(PARKED);
    frame();
    dispatch(terminal.scrollbar, 'keydown', { key: 'ArrowUp' });
    expect(frame().get('line-91')).toBe(start + 3 * CELL_HEIGHT);
  });

  test('dragging a selection past the edge never takes a line below the view', async () => {
    const { terminal, frame, wheel, dispatch, timers } = await createSurface();
    frame();
    wheel({ deltaY: -(10 * CELL_HEIGHT + 9), wheelDeltaY: 567 });
    const lines = frame();
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: 100 };
    dispatch(terminal.canvas, 'pointerdown', { ...pointer, clientY: topOf(lines.get('line-85')!) });
    dispatch(terminal.canvas, 'pointermove', { ...pointer, clientY: HEIGHT + 20 });
    timers.at(-1)!();
    const selected = terminal.getSelection().trim().split('\n').at(-1)!;
    expect(frame().has(selected)).toBe(true);
  });

  test('hiding the terminal ends a glide where it is', async () => {
    const { terminal, frame, wheel } = await createSurface();
    frame();
    wheel({ deltaY: -180, wheelDeltaY: 120 });
    const stopped = frame().get('line-91')!;
    terminal.setVisible(false);
    terminal.setVisible(true);
    terminal.refresh();
    expect(frame().get('line-91')).toBe(stopped);
  });

  test('touch scrolls by pixels through the same path', async () => {
    const { terminal, frame } = await createSurface();
    const start = frame().get('line-95')!;
    terminal.scrollPixels(-7);
    expect(frame().get('line-95')).toBe(start + 7);
  });

  test('new output leaves text parked between two rows where it is', async () => {
    const { terminal, frame, wheel } = await createSurface();
    frame();
    wheel({ deltaY: -100, wheelDeltaY: 301 });
    const parked = frame().get('line-90')!;
    terminal.write('more\r\nmore\r\n');
    terminal.refresh();
    expect(frame().get('line-90')).toBe(parked);
  });

  test('less than a row from the end keeps following output at that distance', async () => {
    const { terminal, frame, wheel, box } = await createSurface();
    const last = frame().get('line-99')!;
    wheel({ deltaY: -1, wheelDeltaY: 3 });
    frame();
    terminal.write('a1\r\na2\r\na3\r\n');
    expect(frame().get('a3')).toBe(last + 1);
    // A full-screen program that opens and closes leaves the terminal following.
    terminal.write('\x1b[?1049hvim');
    frame();
    terminal.write('\x1b[?1049l');
    terminal.write('b1\r\nb2\r\n');
    expect(frame().get('b2')).toBe(last);
    // So does a resize.
    wheel({ deltaY: -1, wheelDeltaY: 3 });
    frame();
    box.height -= 3 * CELL_HEIGHT;
    terminal.fit();
    terminal.write('c1\r\nc2\r\n');
    expect(frame().get('c2')).toBe(last - 3 * CELL_HEIGHT + 1);
    // Slow scrolling still adds up, and after a row the text stays put.
    for (let step = 0; step < 20; step += 1) {
      wheel({ deltaY: -1, wheelDeltaY: 3 });
      frame();
    }
    terminal.refresh();
    const parked = frame().get('b2');
    expect(parked).toBeGreaterThan(0);
    terminal.write('d1\r\nd2\r\n');
    terminal.refresh();
    expect(frame().get('b2')).toBe(parked);
  });

  test('full-screen programs still receive whole lines', async () => {
    const { terminal, frame, wheel, sent } = await createSurface();
    terminal.write('\x1b[?1049h');
    frame();
    wheel({ deltaY: 2, deltaMode: 1 });
    expect(sent).toEqual(['\x1b[B\x1b[B']);
  });
});
